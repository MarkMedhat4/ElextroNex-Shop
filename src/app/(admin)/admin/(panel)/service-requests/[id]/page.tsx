import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, card } from "@/components/admin/ui";
import { Button, btn } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { sendQuotation, updateServiceRequest } from "@/app/actions/admin-services";
import { getStatuses } from "@/lib/services/queries";
import { statusText } from "@/lib/services/types";
import { getNotes } from "@/lib/internal-notes";
import { can } from "@/lib/admin-roles";
import { formatEgp } from "@/lib/money";

export const metadata = { title: "Service request" };

export default async function AdminServiceRequest({ params }: PageProps<"/admin/service-requests/[id]">) {
  const admin = await requireAdmin("requests");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = createAdminClient();
  const { data: r } = await db.from("service_requests").select("*").eq("id", id).maybeSingle();
  if (!r) notFound();
  const [{ data: files }, { data: quotes }, { data: events }, { data: customer }, { data: account }, notes, statuses] = await Promise.all([
    db.from("service_attachments").select("id,storage_path,original_name,size_bytes").eq("request_id", id).order("created_at"),
    db.from("quotations").select("*").eq("request_id", id).order("created_at", { ascending: false }),
    db.from("service_request_events").select("*").eq("request_id", id).order("id"),
    db.from("profiles").select("full_name,phone").eq("id", r.user_id).maybeSingle(),
    db.auth.admin.getUserById(r.user_id),
    getNotes(db, "service_requests", [id]),
    getStatuses(),
  ]);
  const storage = db.storage.from("service-attachments");
  const signed = await Promise.all((files ?? []).map(async (f) => ({ ...f, url: (await storage.createSignedUrl(f.storage_path, 300, { download: f.original_name })).data?.signedUrl ?? null })));
  const email = account?.user?.email;
  const wa = `https://wa.me/${r.contact_phone.replace(/\D/g, "").replace(/^0/, "20")}?text=${encodeURIComponent(r.request_no)}`;
  return (
    <>
      <AdminTitle title={`${r.request_no} — ${r.service_name_en}`} />
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className={card}>
            <h2 className="mb-2 font-bold text-navy" dir="auto">{r.title}</h2>
            <p className="whitespace-pre-line text-sm leading-7" dir="auto">{r.description}</p>
            <p className="mt-3 text-sm text-muted-foreground">Budget: {r.budget_cents == null ? "not given" : formatEgp(r.budget_cents)}</p>
          </section>
          <section className={card}>
            <h2 className="mb-2 font-bold text-navy">Customer</h2>
            <p className="text-sm">{customer?.full_name || "—"} · <span dir="ltr">{r.contact_phone}</span> {email && <>· <span dir="ltr">{email}</span></>}</p>
            <p className="text-sm text-muted-foreground">Prefers: {r.preferred_contact}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a className={btn("outline", "sm")} href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>
              <a className={btn("outline", "sm")} href={`tel:${r.contact_phone}`}>Call</a>
              {email && <a className={btn("outline", "sm")} href={`mailto:${email}?subject=${encodeURIComponent(r.request_no)}`}>Email</a>}
            </div>
          </section>
          <section className={card}>
            <h2 className="mb-2 font-bold text-navy">Attachments ({signed.length})</h2>
            <ul className="flex flex-col gap-1 text-sm">{signed.map((f) => <li key={f.id}>{f.url ? <a href={f.url} className="font-medium text-navy underline" dir="auto">{f.original_name}</a> : f.original_name} <span className="text-muted-foreground">({Math.ceil(f.size_bytes / 1024)} KB)</span></li>)}</ul>
            <p className="mt-2 text-xs text-muted-foreground">Files are private; links expire after 5 minutes. Open downloads with care.</p>
          </section>
          <section className={card}>
            <h2 className="mb-2 font-bold text-navy">History (visible to the customer)</h2>
            <ul className="flex flex-col gap-2 text-sm">{(events ?? []).map((e) => <li key={e.id}><span className="text-xs text-muted-foreground">{new Date(e.created_at).toLocaleString("en-GB")} · {e.from_admin ? "ElectroNex" : "Customer"}</span>{e.status && <b className="ms-2">{statusText(statuses, e.status, "en")}</b>}{e.message && <p className="whitespace-pre-line" dir="auto">{e.message}</p>}</li>)}</ul>
          </section>
        </div>
        <div className="flex flex-col gap-6">
          <section className={card}>
            <h2 className="mb-3 font-bold text-navy">Status and notes</h2>
            <form action={updateServiceRequest} className="flex flex-col gap-3">
              <input type="hidden" name="id" value={r.id} />
              <Field label="Status"><Select name="status" defaultValue={r.status}>{statuses.map((s) => <option key={s.code} value={s.code}>{s.label_en}</option>)}</Select></Field>
              <Field label="Estimated completion date"><Input name="eta" type="date" defaultValue={r.estimated_completion ?? ""} /></Field>
              <Field label="Message to the customer (optional)"><Textarea name="message" maxLength={1000} dir="auto" /></Field>
              <Field label="Internal technical notes (never shown to the customer)"><Textarea name="notes" defaultValue={notes.get(r.id) ?? ""} maxLength={4000} dir="auto" /></Field>
              <Button>Save</Button>
            </form>
          </section>
          <section className={card}>
            <h2 className="mb-3 font-bold text-navy">Quotations</h2>
            <ul className="mb-4 flex flex-col gap-2 text-sm">{(quotes ?? []).map((q) => <li key={q.id} className="rounded-lg border border-border p-3"><b>{formatEgp(q.amount_cents)}</b> · {q.status}{q.estimated_days ? ` · ${q.estimated_days} days` : ""}{q.details && <p className="whitespace-pre-line text-muted-foreground" dir="auto">{q.details}</p>}{q.response_note && <p dir="auto">Customer: {q.response_note}</p>}</li>)}</ul>
            {can(admin.role, "quotations") ? (
              <form action={sendQuotation} className="flex flex-col gap-3">
                <input type="hidden" name="id" value={r.id} />
                <Field label="Final price (EGP)"><Input name="amount" inputMode="decimal" required dir="ltr" /></Field>
                <Field label="Estimated duration (days)"><Input name="days" type="number" min={1} dir="ltr" /></Field>
                <Field label="Details shown to the customer"><Textarea name="details" maxLength={2000} dir="auto" /></Field>
                <Button>Send quotation</Button>
                <p className="text-xs text-muted-foreground">Sending a new quotation replaces the open one.</p>
              </form>
            ) : <p className="text-sm text-muted-foreground">Only owners and managers can send quotations.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
