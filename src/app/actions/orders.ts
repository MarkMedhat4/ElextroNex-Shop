"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth";
import { cartLinesSchema, couponCodeSchema, fieldErrorsOf, lang as langSchema, paymentMethodSchema, shippingSchema, type ActionResult } from "@/lib/validation/schemas";
import { audit, clientIp, rateLimit } from "@/lib/security";
import { getDictionary } from "@/lib/i18n";
import { couponError } from "@/lib/shop/coupons";

const placeOrderSchema = z.object({ lang: langSchema, lines: cartLinesSchema.min(1), shipping: shippingSchema, method: paymentMethodSchema, coupon: couponCodeSchema.optional() });

/** Creates the order atomically in the database (prices, stock, shipping all computed server-side). */
export async function placeOrder(input: unknown): Promise<ActionResult<{ orderId: string; orderNo: string }>> {
  const lang = langSchema.catch("en").parse((input as { lang?: string } | null)?.lang);
  const t = getDictionary(lang);
  const user = await getUser();
  if (!user) return { ok: false, message: t.checkout.loginRequired };
  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: t.common.error, fieldErrors: fieldErrorsOf(parsed.error) };
  if (!(await rateLimit(`order:${user.id}`, 10, 3600)) || !(await rateLimit(`order-ip:${await clientIp()}`, 30, 3600))) return { ok: false, message: t.account.tooMany };

  // merge duplicate lines
  const merged = new Map<string, number>();
  parsed.data.lines.forEach((l) => merged.set(l.id, (merged.get(l.id) ?? 0) + l.qty));
  const items = [...merged].map(([product_id, quantity]) => ({ product_id, quantity }));

  const admin = createAdminClient();
  const args = { p_user: user.id, p_items: items, p_shipping: parsed.data.shipping, p_payment_method: parsed.data.method };
  // Without a code the original V1 function is used; the coupon function wraps it in the same transaction.
  const { data, error } = parsed.data.coupon
    ? await admin.rpc("create_order_with_coupon", { ...args, p_code: parsed.data.coupon })
    : await admin.rpc("create_order", args);
  if (error) {
    const known = /(OUT_OF_STOCK|PRODUCT_UNAVAILABLE|INVALID_QTY)/.test(error.message);
    return { ok: false, message: couponError(error.message, t) ?? (known ? t.checkout.priceChanged : t.common.error) };
  }
  const row = Array.isArray(data) ? data[0] : data;
  await audit(user.id, "order.create", "order", row.order_id, { order_no: row.order_no, total_cents: row.total_cents });
  revalidatePath(`/${lang}/account`);
  return { ok: true, orderId: row.order_id as string, orderNo: row.order_no as string };
}

/** Customer accepts or declines an additional shipping charge proposed by the admin. */
export async function respondExtraShipping(fd: FormData) {
  const lang = langSchema.catch("en").parse(fd.get("lang"));
  const user = await getUser();
  const parsed = z.object({ id: z.uuid(), accept: z.enum(["yes", "no"]) }).safeParse({ id: fd.get("id"), accept: fd.get("accept") });
  if (!user || !parsed.success) return;
  const admin = createAdminClient();
  const { data: o } = await admin.from("orders").select("*").eq("id", parsed.data.id).eq("user_id", user.id).maybeSingle();
  if (!o || o.extra_shipping_status !== "proposed") return;
  if (parsed.data.accept === "yes") {
    const total = o.subtotal_cents - o.discount_cents + o.shipping_cents + o.extra_shipping_cents;
    await admin.from("orders").update({ extra_shipping_status: "accepted", total_cents: total }).eq("id", o.id);
    await admin.from("payments").update({ amount_cents: total }).eq("order_id", o.id);
  } else {
    await admin.from("orders").update({ extra_shipping_status: "declined" }).eq("id", o.id);
  }
  await audit(user.id, `order.extra_shipping.${parsed.data.accept === "yes" ? "accepted" : "declined"}`, "order", o.id);
  revalidatePath(`/${lang}/account/orders/${o.id}`);
}
