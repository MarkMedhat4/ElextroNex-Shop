"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { cartLinesSchema } from "@/lib/validation/schemas";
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
