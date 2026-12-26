"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminOrNull } from "@/lib/auth";
import { ROLES, type Capability } from "@/lib/admin-roles";
import { audit } from "@/lib/security";
import { toPiastres } from "@/lib/money";
import { couponCodeSchema } from "@/lib/validation/schemas";

async function guard(cap: Capability) {
  const admin = await getAdminOrNull(cap);
  if (!admin) throw new Error("FORBIDDEN");
  return admin;
}
const s = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string).trim() : "");
const back = (path: string, message: string) => redirect(`${path}?msg=${encodeURIComponent(message)}`);

// ── Coupons ────────────────────────────────────────────────────────────────
export async function createCoupon(fd: FormData) {
  const admin = await guard("coupons");
  const amount = z.string().regex(/^\d{1,6}(\.\d{1,2})?$/);
  const p = z.object({
    code: couponCodeSchema, kind: z.enum(["percent", "fixed"]), value: amount, min_subtotal: amount.or(z.literal("")),
    min_items: z.coerce.number().int().min(0).max(100000), max_uses: z.coerce.number().int().min(1).max(1_000_000).nullable(),
    per_user_limit: z.coerce.number().int().min(1).max(1000), starts_at: z.iso.date().or(z.literal("")), ends_at: z.iso.date().or(z.literal("")),
  }).safeParse({
    code: s(fd, "code"), kind: s(fd, "kind"), value: s(fd, "value"), min_subtotal: s(fd, "min_subtotal"), min_items: s(fd, "min_items") || 0,
    max_uses: s(fd, "max_uses") || null, per_user_limit: s(fd, "per_user_limit") || 1, starts_at: s(fd, "starts_at"), ends_at: s(fd, "ends_at"),
  });
  if (!p.success) back("/admin/coupons", "Check the fields: the code needs 3-30 letters, digits or dashes.");
  const d = p.data!;
  const value = d.kind === "percent" ? Math.round(Number(d.value)) : toPiastres(Number(d.value));
  if (value <= 0 || (d.kind === "percent" && value > 90)) back("/admin/coupons", "Percent discounts must be 1-90; fixed discounts must be above zero.");
  const { error } = await createAdminClient().from("coupons").insert({
    code: d.code, kind: d.kind, value, min_subtotal_cents: d.min_subtotal ? toPiastres(Number(d.min_subtotal)) : 0, min_items: d.min_items,
    max_uses: d.max_uses, per_user_limit: d.per_user_limit,
    // Dates are whole days in Egypt time.
    starts_at: d.starts_at ? `${d.starts_at}T00:00:00+02:00` : null, ends_at: d.ends_at ? `${d.ends_at}T23:59:59+02:00` : null,
  });
  if (error) back("/admin/coupons", error.code === "23505" ? "That code already exists." : "Could not save. Is migration 0007 applied and the end date after the start date?");
  await audit(admin.id, "coupon.create", "coupon", d.code, { kind: d.kind, value });
  revalidatePath("/admin/coupons");
  back("/admin/coupons", `Coupon ${d.code} created.`);
}

export async function toggleCoupon(fd: FormData) {
  const admin = await guard("coupons");
  const p = z.object({ id: z.uuid(), active: z.enum(["true", "false"]) }).safeParse({ id: fd.get("id"), active: fd.get("active") });
  if (!p.success) return;
  await createAdminClient().from("coupons").update({ is_active: p.data.active === "true" }).eq("id", p.data.id);
  await audit(admin.id, "coupon.toggle", "coupon", p.data.id, { active: p.data.active });
  revalidatePath("/admin/coupons");
}

// ── Inventory ──────────────────────────────────────────────────────────────
export async function adjustStock(fd: FormData) {
  const admin = await guard("inventory");
  const p = z.object({ sku: z.string().min(2).max(40), delta: z.coerce.number().int().min(-1_000_000).max(1_000_000), reason: z.enum(["restock", "correction", "damage", "return", "adjustment"]), note: z.string().max(300) })
    .safeParse({ sku: s(fd, "sku"), delta: s(fd, "delta"), reason: s(fd, "reason"), note: s(fd, "note") });
  if (!p.success || p.data.delta === 0) back("/admin/inventory", "Enter a SKU and a non-zero whole number.");
  const d = p.data!;
  const db = createAdminClient();
  const { data: product } = await db.from("products").select("id").eq("sku", d.sku).maybeSingle();
  if (!product) back("/admin/inventory", `No product with SKU ${d.sku}.`);
  const { data, error } = await db.rpc("adjust_stock", { p_product: product!.id, p_delta: d.delta, p_reason: d.reason, p_note: d.note, p_actor: admin.id });
  if (error) back("/admin/inventory", /INSUFFICIENT_STOCK/.test(error.message) ? "Not enough stock: it cannot go below zero." : "Could not adjust stock. Is migration 0006 applied?");
  await audit(admin.id, "inventory.adjust", "product", product!.id, { delta: d.delta, reason: d.reason });
  revalidatePath("/", "layout");
  back("/admin/inventory", `${d.sku} stock is now ${data}.`);
}

export async function setThreshold(fd: FormData) {
  const admin = await guard("inventory");
  const p = z.object({ id: z.uuid(), threshold: z.coerce.number().int().min(0).max(100000) }).safeParse({ id: fd.get("id"), threshold: fd.get("threshold") });
  if (!p.success) return;
  await createAdminClient().from("products").update({ low_stock_threshold: p.data.threshold }).eq("id", p.data.id);
  await audit(admin.id, "inventory.threshold", "product", p.data.id, { threshold: p.data.threshold });
  revalidatePath("/admin/inventory");
}

// ── Admin team (owner only) ────────────────────────────────────────────────
export async function addAdmin(fd: FormData) {
  const admin = await guard("admins");
  const p = z.object({ email: z.email().max(160), username: z.string().min(2).max(60), role: z.enum(ROLES) })
    .safeParse({ email: s(fd, "email").toLowerCase(), username: s(fd, "username"), role: s(fd, "role") });
  if (!p.success) back("/admin/team", "Enter a valid email, name and role.");
  const d = p.data!;
  const db = createAdminClient();
  // The person must register on the website first; no password is ever set from here.
  let userId: string | null = null;
  for (let page = 1; page <= 20 && !userId; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 500 });
    if (error || !data.users.length) break;
    userId = data.users.find((u) => u.email?.toLowerCase() === d.email && u.email_confirmed_at)?.id ?? null;
  }
  if (!userId) back("/admin/team", "No confirmed account with that email. Ask them to register on the website and confirm their email first.");
  const { error } = await db.from("admin_users").insert({ user_id: userId!, username: d.username, role: d.role });
  if (error) back("/admin/team", "Could not add: already an admin, name taken, or migration 0006 not applied.");
  await audit(admin.id, "admin.add", "admin_user", userId!, { role: d.role });
  back("/admin/team", "Admin added.");
}

export async function changeAdmin(fd: FormData) {
  const admin = await guard("admins");
  const p = z.object({ id: z.uuid(), role: z.enum(ROLES), op: z.enum(["role", "remove"]) }).safeParse({ id: fd.get("id"), role: fd.get("role"), op: fd.get("op") });
  if (!p.success) return;
  if (p.data.id === admin.id) back("/admin/team", "You cannot change or remove your own access.");
  const db = createAdminClient();
  const res = p.data.op === "remove" ? await db.from("admin_users").delete().eq("user_id", p.data.id) : await db.from("admin_users").update({ role: p.data.role }).eq("user_id", p.data.id);
  if (res.error) back("/admin/team", "Change refused: there must always be at least one owner.");
  await audit(admin.id, `admin.${p.data.op}`, "admin_user", p.data.id, { role: p.data.role });
  back("/admin/team", "Saved.");
}
