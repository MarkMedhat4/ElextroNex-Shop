"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth";
import { audit, rateLimit } from "@/lib/security";
import { getDictionary } from "@/lib/i18n";
import { toPiastres } from "@/lib/money";
import { fieldErrorsOf, lang as langSchema, serviceRequestSchema, type ActionResult } from "@/lib/validation/schemas";
import { CUSTOMER_CANCELLABLE, CLOSED_STATUSES } from "@/lib/services/types";

const str = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : "");

/** Creates the request only; files are uploaded one by one to the attachments route afterwards. */
export async function createServiceRequest(_: unknown, fd: FormData): Promise<ActionResult<{ id: string }>> {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const t = getDictionary(lang);
  const user = await getUser();
  if (!user) return { ok: false, message: t.sreq.loginRequired };
  const parsed = serviceRequestSchema.safeParse({
    service: str(fd, "service"), title: str(fd, "title"), description: str(fd, "description"),
    budget: str(fd, "budget") || undefined, contact_phone: str(fd, "contact_phone"), preferred_contact: str(fd, "preferred_contact"),
  });
  if (!parsed.success) return { ok: false, message: t.common.error, fieldErrors: fieldErrorsOf(parsed.error) };
  if (!(await rateLimit(`service:${user.id}`, 8, 3600))) return { ok: false, message: t.account.tooMany };
  const db = createAdminClient();
  const { data: service, error: serviceError } = await db.from("services").select("id,name_en,name_ar").eq("slug", parsed.data.service).eq("is_active", true).maybeSingle();
  if (serviceError || !service) return { ok: false, message: t.sreq.unavailable };
  const { budget, service: _slug, ...rest } = parsed.data;
  void _slug;
  const { data, error } = await db.from("service_requests")
    .insert({ ...rest, user_id: user.id, service_id: service.id, service_name_en: service.name_en, service_name_ar: service.name_ar, budget_cents: budget === undefined ? null : toPiastres(budget) })
    .select("id").single();
  if (error || !data) return { ok: false, message: t.common.error };
  await db.from("service_request_events").insert({ request_id: data.id, status: "new_request" });
  await audit(user.id, "service.request", "service_request", data.id, { service: parsed.data.service });
  revalidatePath(`/${lang}/account/requests`);
  return { ok: true, id: data.id as string };
}

async function ownRequest(fd: FormData) {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const user = await getUser();
  const id = z.uuid().safeParse(str(fd, "id"));
  if (!user || !id.success) return null;
  const db = createAdminClient();
  const { data } = await db.from("service_requests").select("id,user_id,status").eq("id", id.data).eq("user_id", user.id).maybeSingle();
  return data ? { lang, user, db, request: data as { id: string; status: string } } : null;
}

export async function respondQuotation(fd: FormData) {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const user = await getUser();
  const p = z.object({ quotation: z.uuid(), decision: z.enum(["accept", "reject"]), note: z.string().trim().max(500) })
    .safeParse({ quotation: str(fd, "quotation"), decision: str(fd, "decision"), note: str(fd, "note") });
  if (!user || !p.success) return;
  // The database function checks ownership and that the quotation is still open.
  const { data, error } = await createAdminClient().rpc("respond_quotation", { p_quotation: p.data.quotation, p_user: user.id, p_accept: p.data.decision === "accept", p_note: p.data.note });
  if (!error) await audit(user.id, `quotation.${p.data.decision}`, "service_request", data as string);
  revalidatePath(`/${lang}/account/requests`, "layout");
}

export async function sendRequestMessage(fd: FormData) {
  const ctx = await ownRequest(fd);
  const message = str(fd, "message").trim().slice(0, 1000);
  if (!ctx || !message || CLOSED_STATUSES.includes(ctx.request.status)) return;
  if (!(await rateLimit(`service-msg:${ctx.user.id}`, 30, 3600))) return;
  const next = ctx.request.status === "waiting_for_customer" ? "under_review" : null;
  if (next) await ctx.db.from("service_requests").update({ status: next }).eq("id", ctx.request.id);
  await ctx.db.from("service_request_events").insert({ request_id: ctx.request.id, message, status: next });
  revalidatePath(`/${ctx.lang}/account/requests/${ctx.request.id}`);
}

export async function cancelServiceRequest(fd: FormData) {
  const ctx = await ownRequest(fd);
  if (!ctx || !CUSTOMER_CANCELLABLE.includes(ctx.request.status)) return;
  await ctx.db.from("service_requests").update({ status: "cancelled" }).eq("id", ctx.request.id);
  await ctx.db.from("quotations").update({ status: "superseded" }).eq("request_id", ctx.request.id).eq("status", "sent");
  await ctx.db.from("service_request_events").insert({ request_id: ctx.request.id, status: "cancelled" });
  await audit(ctx.user.id, "service.cancel", "service_request", ctx.request.id);
  revalidatePath(`/${ctx.lang}/account/requests/${ctx.request.id}`);
}
