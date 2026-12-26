"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { cartLinesSchema, couponCodeSchema, lang as langSchema } from "@/lib/validation/schemas";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth";
import { rateLimit } from "@/lib/security";
import { getDictionary } from "@/lib/i18n";
import { couponError } from "@/lib/shop/coupons";
import { PRODUCT_COLUMNS, isAvailable, type Product } from "@/lib/shop/types";
import { getShippingSettings } from "@/lib/shop/queries";

type Row = Product & { categories: Product["categories"] | Product["categories"][] };
const norm = (r: Row): Product => ({ ...r, categories: Array.isArray(r.categories) ? (r.categories[0] ?? null) : r.categories });

export interface PricedLine { id: string; qty: number; product: Product | null; line_total_cents: number; available: boolean }

/** Trusted pricing: reads current DB prices; the browser only sends product ids and quantities. */
export async function getCartDetails(input: unknown) {
  const lines = cartLinesSchema.safeParse(input);
  if (!lines.success) return { lines: [] as PricedLine[], subtotal_cents: 0 };
  const sb = await createClient();
  const ids = [...new Set(lines.data.map((l) => l.id))];
  const { data } = ids.length ? await sb.from("products").select(PRODUCT_COLUMNS).in("id", ids) : { data: [] };
  const byId = new Map(((data ?? []) as unknown as Row[]).map((r) => [r.id, norm(r)]));
  const priced: PricedLine[] = lines.data.map((l) => {
    const product = byId.get(l.id) ?? null;
    const available = Boolean(product) && isAvailable(product!) && (!product!.track_inventory || product!.stock_quantity >= l.qty);
    return { id: l.id, qty: l.qty, product, available, line_total_cents: product ? product.price_cents * l.qty : 0 };
  });
  const subtotal_cents = priced.filter((l) => l.product && l.available).reduce((s, l) => s + l.line_total_cents, 0);
  return { lines: priced, subtotal_cents };
}

export async function getProductsByIds(input: unknown): Promise<Product[]> {
  const ids = z.array(z.uuid()).max(200).safeParse(input);
  if (!ids.success || !ids.data.length) return [];
  const sb = await createClient();
  const { data } = await sb.from("products").select(PRODUCT_COLUMNS).in("id", ids.data);
  return ((data ?? []) as unknown as Row[]).map(norm);
}

export async function searchForKit(q: unknown): Promise<Product[]> {
  const term = z.string().trim().max(60).safeParse(q);
  if (!term.success) return [];
  const sb = await createClient();
  const { data: ids } = await sb.rpc("search_products", { p_q: term.data || null, p_limit: 12, p_offset: 0 });
  const list = (ids ?? []) as { id: string }[];
  if (!list.length) return [];
  const { data } = await sb.from("products").select(PRODUCT_COLUMNS).in("id", list.map((i) => i.id));
  const byId = new Map(((data ?? []) as unknown as Row[]).map((r) => [r.id, norm(r)]));
  return list.map((i) => byId.get(i.id)).filter(Boolean) as Product[];
}

export async function getShippingConfig() { return getShippingSettings(); }

/** Preview of a discount code. The order function recalculates it, so this is display only. */
export async function quoteCoupon(input: unknown): Promise<{ ok: true; code: string; discount_cents: number } | { ok: false; message: string }> {
  const p = z.object({ lang: langSchema, code: z.string().max(40), lines: cartLinesSchema.min(1) }).safeParse(input);
  const t = getDictionary(p.success ? p.data.lang : "en");
  const invalid = { ok: false as const, message: t.coupon.errors.invalid };
  const code = couponCodeSchema.safeParse(p.success ? p.data.code : "");
  if (!p.success || !code.success) return invalid;
  const user = await getUser();
  if (!user) return { ok: false, message: t.checkout.loginRequired };
  if (!(await rateLimit(`coupon:${user.id}`, 30, 3600))) return { ok: false, message: t.account.tooMany };
  const { subtotal_cents, lines } = await getCartDetails(p.data.lines);
  const items = lines.filter((l) => l.product && l.available).reduce((n, l) => n + l.qty, 0);
  const { data, error } = await createAdminClient().rpc("coupon_discount", { p_code: code.data, p_user: user.id, p_subtotal: subtotal_cents, p_items: items });
  if (error) return { ok: false, message: couponError(error.message, t) ?? t.coupon.errors.invalid };
  return { ok: true, code: code.data, discount_cents: data as number };
}
