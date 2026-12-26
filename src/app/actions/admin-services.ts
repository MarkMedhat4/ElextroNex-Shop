"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminOrNull } from "@/lib/auth";
import type { Capability } from "@/lib/admin-roles";
import { audit } from "@/lib/security";
import { saveNote } from "@/lib/internal-notes";
import { toPiastres } from "@/lib/money";
import { SERVICE_STATUSES } from "@/lib/services/types";
import { SERVICE_ICONS } from "@/components/services/service-icon";

async function guard(cap: Capability) {
  const admin = await getAdminOrNull(cap);
  if (!admin) throw new Error("FORBIDDEN");
  return admin;
}
const s = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string).trim() : "");
const money = z.string().regex(/^\d{1,7}(\.\d{1,2})?$/);
const refresh = (id: string) => revalidatePath(`/admin/service-requests/${id}`);
const codes = SERVICE_STATUSES.map((x) => x.code) as [string, ...string[]];

export async function updateServiceRequest(fd: FormData) {
  const admin = await guard("requests");
  const p = z.object({ id: z.uuid(), status: z.enum(codes), eta: z.iso.date().or(z.literal("")), notes: z.string().max(4000), message: z.string().max(1000) })
    .safeParse({ id: fd.get("id"), status: fd.get("status"), eta: s(fd, "eta"), notes: s(fd, "notes"), message: s(fd, "message") });
  if (!p.success) return;
  const db = createAdminClient();
  const { data: cur } = await db.from("service_requests").select("status").eq("id", p.data.id).maybeSingle();
  if (!cur) return;
  const { error } = await db.from("service_requests").update({ status: p.data.status, estimated_completion: p.data.eta || null }).eq("id", p.data.id);
  if (error) return;
  await saveNote(db, "service_requests", p.data.id, p.data.notes);
  const changed = cur.status !== p.data.status;
  if (changed || p.data.message) {
    await db.from("service_request_events").insert({ request_id: p.data.id, status: changed ? p.data.status : null, message: p.data.message || null, from_admin: true });
  }
  await audit(admin.id, "service_request.update", "service_request", p.data.id, { status: p.data.status });
  refresh(p.data.id);
}

export async function sendQuotation(fd: FormData) {
  const admin = await guard("quotations");
  const p = z.object({ id: z.uuid(), amount: money, details: z.string().max(2000), days: z.coerce.number().int().min(1).max(3650).nullable() })
    .safeParse({ id: fd.get("id"), amount: s(fd, "amount"), details: s(fd, "details"), days: s(fd, "days") || null });
  if (!p.success || toPiastres(Number(p.data.amount)) <= 0) return;
  const { error } = await createAdminClient().rpc("send_quotation", { p_request: p.data.id, p_amount: toPiastres(Number(p.data.amount)), p_details: p.data.details, p_days: p.data.days, p_admin: admin.id });
  if (!error) await audit(admin.id, "quotation.send", "service_request", p.data.id, { amount: p.data.amount });
  refresh(p.data.id);
}

export async function saveService(fd: FormData) {
  const admin = await guard("catalog");
  const lines = (k: string) => s(fd, k).split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 20);
  const p = z.object({
    id: z.uuid().or(z.literal("")), slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(80), icon: z.enum(SERVICE_ICONS as [string, ...string[]]),
    name_en: z.string().min(2).max(120), name_ar: z.string().min(2).max(120), summary_en: z.string().max(300), summary_ar: z.string().max(300),
    description_en: z.string().max(3000), description_ar: z.string().max(3000), price: money.or(z.literal("")),
    sort_order: z.coerce.number().int().min(0).max(1000), is_active: z.boolean(),
  }).safeParse({
    ...Object.fromEntries(["id", "slug", "icon", "name_en", "name_ar", "summary_en", "summary_ar", "description_en", "description_ar", "price", "sort_order"].map((k) => [k, s(fd, k)])),
    is_active: fd.get("is_active") === "on",
  });
  if (!p.success) return;
  const { id, price, ...rest } = p.data;
  const row = { ...rest, features_en: lines("features_en"), features_ar: lines("features_ar"), starting_price_cents: price === "" ? null : toPiastres(Number(price)) };
  const db = createAdminClient();
  const res = id ? await db.from("services").update(row).eq("id", id).select("id").single() : await db.from("services").insert(row).select("id").single();
  if (!res.error) await audit(admin.id, id ? "service.update" : "service.create", "service", res.data.id, { slug: row.slug });
  revalidatePath("/", "layout");
}

export async function saveStatusLabel(fd: FormData) {
  const admin = await guard("settings");
  const p = z.object({ code: z.enum(codes), label_en: z.string().min(2).max(60), label_ar: z.string().min(2).max(60) })
    .safeParse({ code: fd.get("code"), label_en: s(fd, "label_en"), label_ar: s(fd, "label_ar") });
  if (!p.success) return;
  const { code, ...labels } = p.data;
  await createAdminClient().from("service_statuses").update(labels).eq("code", code);
  await audit(admin.id, "service.status_label", "service_status", code, labels);
  revalidatePath("/", "layout");
}
