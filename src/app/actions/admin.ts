"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminOrNull } from "@/lib/auth";
import { audit } from "@/lib/security";
import { CONTENT_KEYS } from "@/lib/content";
import { saveNote } from "@/lib/internal-notes";
import type { Capability } from "@/lib/admin-roles";
import { checkImageFile } from "@/lib/uploads";
import { toPiastres } from "@/lib/money";
import { fieldErrorsOf, type ActionResult } from "@/lib/validation/schemas";

async function guard(cap: Capability) {
  const admin = await getAdminOrNull(cap);
  if (!admin) throw new Error("FORBIDDEN");
  return admin;
}
const slugRe = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const s = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string).trim() : "");

const productSchema = z.object({
  sku: z.string().trim().min(2).max(40), slug: z.string().trim().regex(slugRe).max(120),
  category_id: z.uuid().nullable(), name_en: z.string().trim().min(2).max(200), name_ar: z.string().trim().max(200),
  description_en: z.string().trim().max(4000), description_ar: z.string().trim().max(4000),
  price: z.string().trim().regex(/^\d{1,7}(\.\d{1,2})?$/).or(z.literal("")),
  unit: z.enum(["piece", "pack", "wire", "meter", "set"]), pack_size: z.coerce.number().int().min(1).max(100000).nullable(),
  min_qty: z.coerce.number().int().min(1).max(10000), qty_step: z.coerce.number().int().min(1).max(10000),
  stock_quantity: z.coerce.number().int().min(0).max(10_000_000), track_inventory: z.boolean(),
  status: z.enum(["draft", "active", "archived"]), is_featured: z.boolean(), needs_review: z.boolean(),
  specs: z.string().trim().max(4000),
});

function parseSpecs(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  text.split("\n").forEach((l) => { const i = l.indexOf(":"); if (i > 0) out[l.slice(0, i).trim().slice(0, 60)] = l.slice(i + 1).trim().slice(0, 200); });
  return out;
}

export async function saveProduct(_: unknown, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const admin = await guard("catalog");
  const id = s(fd, "id");
  const parsed = productSchema.safeParse({
    sku: s(fd, "sku"), slug: s(fd, "slug"), category_id: s(fd, "category_id") || null, name_en: s(fd, "name_en"), name_ar: s(fd, "name_ar"),
    description_en: s(fd, "description_en"), description_ar: s(fd, "description_ar"), price: s(fd, "price"), unit: s(fd, "unit"),
    pack_size: s(fd, "pack_size") || null, min_qty: s(fd, "min_qty") || 1, qty_step: s(fd, "qty_step") || 1, stock_quantity: s(fd, "stock_quantity") || 0,
    track_inventory: fd.get("track_inventory") === "on", status: s(fd, "status"), is_featured: fd.get("is_featured") === "on", needs_review: fd.get("needs_review") === "on", specs: s(fd, "specs"),
  });
  if (!parsed.success) return { ok: false, message: "Please fix the highlighted fields.", fieldErrors: fieldErrorsOf(parsed.error) };
  const { price, specs, ...rest } = parsed.data;
  const price_cents = price === "" ? null : toPiastres(Number(price));
  if (rest.status === "active" && price_cents === null) return { ok: false, message: "A product needs an approved price before it can be published.", fieldErrors: { price: "required" } };
  const db = createAdminClient();
  const row = { ...rest, price_cents, specs: parseSpecs(specs), description_en: rest.description_en || null, description_ar: rest.description_ar || null };
  let pid = id;
  if (id) {
    if (!z.uuid().safeParse(id).success) return { ok: false, message: "Invalid product." };
    const { error } = await db.from("products").update(row).eq("id", id);
    if (error) return { ok: false, message: error.code === "23505" ? "SKU or slug already exists." : "Could not save product." };
  } else {
    const { data, error } = await db.from("products").insert(row).select("id").single();
    if (error || !data) return { ok: false, message: error?.code === "23505" ? "SKU or slug already exists." : "Could not save product." };
    pid = data.id;
  }
  // optional new main image (stored in public bucket, original bytes untouched)
  const file = fd.get("image");
  if (file instanceof File && file.size > 0) {
    const chk = await checkImageFile(file);
    if (!chk.ok) return { ok: false, message: "Image must be a JPG, PNG or WebP up to 4 MB." };
    const path = chk.path(`products/${pid}`);
    const up = await db.storage.from("product-images").upload(path, chk.bytes, { contentType: chk.mime, upsert: false });
    if (up.error) return { ok: false, message: "Image upload failed." };
    await db.from("product_images").insert({ product_id: pid, storage_path: path, sort_order: 0 });
    await db.from("products").update({ main_image_path: path }).eq("id", pid);
  }
  await audit(admin.id, id ? "product.update" : "product.create", "product", pid, { sku: rest.sku, price_cents, status: rest.status });
  revalidatePath("/", "layout");
  return { ok: true, id: pid };
}

export async function quickStock(fd: FormData) {
  const admin = await guard("inventory");
  const p = z.object({ id: z.uuid(), stock: z.coerce.number().int().min(0).max(10_000_000) }).safeParse({ id: fd.get("id"), stock: fd.get("stock") });
  if (!p.success) return;
  await createAdminClient().from("products").update({ stock_quantity: p.data.stock, track_inventory: true }).eq("id", p.data.id);
  await audit(admin.id, "product.stock", "product", p.data.id, { stock: p.data.stock });
  revalidatePath("/admin/products");
}

export async function setProductStatus(fd: FormData) {
  const admin = await guard("catalog");
  const p = z.object({ id: z.uuid(), status: z.enum(["draft", "active", "archived"]) }).safeParse({ id: fd.get("id"), status: fd.get("status") });
  if (!p.success) return;
  const { error } = await createAdminClient().from("products").update({ status: p.data.status }).eq("id", p.data.id);
  if (!error) await audit(admin.id, "product.status", "product", p.data.id, { status: p.data.status });
  revalidatePath("/", "layout");
}

const categorySchema = z.object({ slug: z.string().regex(slugRe).max(60), name_en: z.string().trim().min(2).max(100), name_ar: z.string().trim().min(1).max(100), sort_order: z.coerce.number().int().min(0).max(1000), is_active: z.boolean() });
export async function saveCategory(fd: FormData) {
  const admin = await guard("catalog");
  const id = s(fd, "id");
  const p = categorySchema.safeParse({ slug: s(fd, "slug"), name_en: s(fd, "name_en"), name_ar: s(fd, "name_ar"), sort_order: s(fd, "sort_order") || 0, is_active: fd.get("is_active") === "on" });
  if (!p.success) return;
  const db = createAdminClient();
  // parent_id is only sent when the form has the field, so this keeps working before migration 0006.
  const parent: { parent_id?: string | null } = fd.has("parent_id") ? { parent_id: z.uuid().safeParse(s(fd, "parent_id")).success ? s(fd, "parent_id") : null } : {};
  const row = { ...p.data, ...parent };
  const res = id && z.uuid().safeParse(id).success ? await db.from("categories").update(row).eq("id", id).select("id").single() : await db.from("categories").insert(row).select("id").single();
  if (!res.error) await audit(admin.id, id ? "category.update" : "category.create", "category", res.data?.id ?? id, p.data);
  revalidatePath("/", "layout");
}

export async function updateOrder(fd: FormData) {
  const admin = await guard("orders");
  const p = z.object({ id: z.uuid(), status: z.enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"]), tracking: z.string().trim().max(80), notes: z.string().trim().max(2000) })
    .safeParse({ id: fd.get("id"), status: fd.get("status"), tracking: s(fd, "tracking"), notes: s(fd, "notes") });
  if (!p.success) return;
  const db = createAdminClient();
  const { data: cur } = await db.from("orders").select("status").eq("id", p.data.id).single();
  if (!cur) return;
  if (p.data.status === "cancelled" && cur.status !== "cancelled") await db.rpc("cancel_order", { p_order: p.data.id });
  else await db.from("orders").update({ status: p.data.status }).eq("id", p.data.id);
  await db.from("orders").update({ tracking_number: p.data.tracking || null }).eq("id", p.data.id);
  await saveNote(db, "orders", p.data.id, p.data.notes);
  await audit(admin.id, "order.update", "order", p.data.id, { status: p.data.status });
  revalidatePath(`/admin/orders/${p.data.id}`);
}

/** Admin-only payment decision. Payments are never approved automatically anywhere in the system. */
export async function reviewPayment(fd: FormData) {
  const admin = await guard("payments");
  const p = z.object({ id: z.uuid(), decision: z.enum(["paid", "rejected", "refunded", "unpaid"]), reason: z.string().trim().max(300) }).safeParse({ id: fd.get("id"), decision: fd.get("decision"), reason: s(fd, "reason") });
  if (!p.success) return;
  if (p.data.decision === "rejected" && !p.data.reason) return; // rejection needs a reason
  const db = createAdminClient();
  const now = new Date().toISOString();
  await db.from("payments").update({ status: p.data.decision, rejection_reason: p.data.decision === "rejected" ? p.data.reason : null, reviewed_by: admin.id, reviewed_at: now }).eq("order_id", p.data.id);
  const patch: Record<string, string> = { payment_status: p.data.decision };
  if (p.data.decision === "paid") patch.status = "confirmed";
  await db.from("orders").update(patch).eq("id", p.data.id).in("status", p.data.decision === "paid" ? ["pending", "confirmed"] : ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"]);
  await audit(admin.id, `payment.${p.data.decision}`, "order", p.data.id, { reason: p.data.reason || undefined });
  revalidatePath(`/admin/orders/${p.data.id}`);
}

/** Propose an extra shipping charge; it only applies after the customer accepts. */
export async function proposeExtraShipping(fd: FormData) {
  const admin = await guard("payments");
  const p = z.object({ id: z.uuid(), amount: z.string().regex(/^\d{1,6}(\.\d{1,2})?$/) }).safeParse({ id: fd.get("id"), amount: s(fd, "amount") });
  if (!p.success) return;
  await createAdminClient().from("orders").update({ extra_shipping_cents: toPiastres(Number(p.data.amount)), extra_shipping_status: "proposed" }).eq("id", p.data.id);
  await audit(admin.id, "order.extra_shipping.proposed", "order", p.data.id, { amount: p.data.amount });
  revalidatePath(`/admin/orders/${p.data.id}`);
}

export async function updateRequest(fd: FormData) {
  const admin = await guard("requests");
  const p = z.object({ kind: z.enum(["buy", "sell"]), id: z.uuid(), status: z.enum(["new", "in_review", "approved", "rejected", "closed"]), notes: z.string().trim().max(2000) }).safeParse({ kind: fd.get("kind"), id: fd.get("id"), status: fd.get("status"), notes: s(fd, "notes") });
  if (!p.success) return;
  const db = createAdminClient();
  const table = p.data.kind === "buy" ? "buy_requests" : "sell_requests";
  await db.from(table).update({ status: p.data.status }).eq("id", p.data.id);
  await saveNote(db, table, p.data.id, p.data.notes);
  await audit(admin.id, `${p.data.kind}_request.update`, `${p.data.kind}_request`, p.data.id, { status: p.data.status });
  revalidatePath("/admin/requests");
}

export async function saveShipping(fd: FormData) {
  const admin = await guard("settings");
  const p = z.object({ fee: z.string().regex(/^\d{1,6}(\.\d{1,2})?$/), free: z.string().max(400) }).safeParse({ fee: s(fd, "fee"), free: s(fd, "free") });
  if (!p.success) return;
  const free = p.data.free.split(",").map((x) => x.trim()).filter(Boolean);
  await createAdminClient().from("shipping_settings").update({ standard_fee_cents: toPiastres(Number(p.data.fee)), free_governorates: free }).eq("id", 1);
  await audit(admin.id, "settings.shipping", "shipping_settings", "1", { fee: p.data.fee, free });
  revalidatePath("/", "layout");
}

export async function saveSiteSetting(fd: FormData) {
  const admin = await guard("settings");
  const p = z.object({ key: z.enum(CONTENT_KEYS), value: z.string().trim().max(8000) }).safeParse({ key: fd.get("key"), value: s(fd, "value") });
  if (!p.success) return;
  await createAdminClient().from("site_settings").upsert({ key: p.data.key, value: p.data.value });
  revalidatePath("/", "layout");
  await audit(admin.id, "settings.site", "site_settings", p.data.key);
}
