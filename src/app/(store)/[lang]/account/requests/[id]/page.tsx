import { notFound } from "next/navigation";
import { z } from "zod";
import { Paperclip } from "lucide-react";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { AccountNav } from "@/components/account/nav";
import { formatDate } from "@/components/account/lists";
import { AddFile } from "@/components/services/add-file";
import { StatusBadge } from "@/components/ui/status-badge";
import { Alert, Textarea, Input } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { signedInUser } from "@/lib/shop/account";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStatuses } from "@/lib/services/queries";
import { CLOSED_STATUSES, CUSTOMER_CANCELLABLE, MAX_ATTACHMENTS, statusText } from "@/lib/services/types";
import { cancelServiceRequest, respondQuotation, sendRequestMessage } from "@/app/actions/services";
import { formatEgp } from "@/lib/money";

export default async function RequestDetailPage({ params, searchParams }: PageProps<"/[lang]/account/requests/[id]">) {
  const { lang, id } = await params;
  if (!isLocale(lang) || !z.uuid().safeParse(id).success) notFound();
  await signedInUser(lang, `/account/requests/${id}`);
  const t = getDictionary(lang);
  const sb = await createClient(); // RLS: only the owner can read this request
  const { data: r } = await sb.from("service_requests").select("*").eq("id", id).maybeSingle();
  if (!r) notFound();
  const [{ data: files }, { data: quotes }, { data: events }, statuses, sp] = await Promise.all([
    sb.from("service_attachments").select("id,storage_path,original_name").eq("request_id", id).order("created_at"),
    sb.from("quotations").select("id,amount_cents,details,estimated_days,status,created_at").eq("request_id", id).order("created_at", { ascending: false }),
    sb.from("service_request_events").select("id,status,message,from_admin,created_at").eq("request_id", id).order("id"),
    getStatuses(),
    searchParams,
  ]);
  // Short-lived links for private files; the rows above already passed the ownership check (RLS).
  const storage = createAdminClient().storage.from("service-attachments");
  const signed = await Promise.all((files ?? []).map(async (f) => ({ ...f, url: (await storage.createSignedUrl(f.storage_path, 300, { download: f.original_name })).data?.signedUrl ?? null })));
  const open = !CLOSED_STATUSES.includes(r.status);
  const card = "rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card";
  return (
    <>
      <PageHeader title={r.title} subtitle={`${r.request_no} · ${lang === "ar" ? r.service_name_ar : r.service_name_en} · ${formatDate(r.created_at, lang)}`} />
      <AccountNav lang={lang} t={t} active="requests" />
      <Container className="grid gap-6 py-10 lg:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          {sp.new === "1" && <Alert kind="success">{t.sreq.created}</Alert>}
          {sp.files === "failed" && <Alert kind="error">{t.sreq.uploadFailed}</Alert>}
          <section className={card}>
            <div className="mb-4 flex flex-wrap items-center gap-3"><StatusBadge status={r.status} label={statusText(statuses, r.status, lang)} />{r.estimated_completion && <span className="text-sm">{t.sreq.estimatedDate}: <b>{formatDate(r.estimated_completion, lang)}</b></span>}</div>
            <p className="whitespace-pre-line text-sm leading-7" dir="auto">{r.description}</p>
            {r.budget_cents != null && <p className="mt-3 text-sm text-muted-foreground">{t.sreq.budgetShort}: {formatEgp(r.budget_cents, lang)}</p>}
          </section>
          <section className={card}>
            <h2 className="mb-4 text-lg font-bold text-navy">{t.sreq.history}</h2>
            <ol className="flex flex-col gap-4 border-s-2 border-sky-100 ps-4">
              {(events ?? []).map((e) => (
                <li key={e.id} className="text-sm">
                  <p className="text-xs text-muted-foreground">{formatDate(e.created_at, lang)} · {e.from_admin ? t.sreq.fromUs : t.sreq.fromYou}</p>
                  {e.status && <p className="font-semibold text-navy">{statusText(statuses, e.status, lang)}</p>}
                  {e.message && <p className="whitespace-pre-line" dir="auto">{e.message}</p>}
                </li>
              ))}
            </ol>
            {open && (
              <form action={sendRequestMessage} className="mt-5 flex flex-col gap-3">
                <input type="hidden" name="lang" value={lang} /><input type="hidden" name="id" value={r.id} />
                <Textarea name="message" required maxLength={1000} aria-label={t.sreq.message} placeholder={t.sreq.message} />
                <Button variant="outline" className="self-start">{t.sreq.send}</Button>
              </form>
            )}
          </section>
        </div>
        <aside className="flex h-fit flex-col gap-6">
          <section className={card}>
            <h2 className="mb-3 text-lg font-bold text-navy">{t.sreq.quotation}</h2>
            {!quotes?.length && <p className="text-sm text-muted-foreground">{t.sreq.noQuote}</p>}
            <ul className="flex flex-col gap-4">
              {(quotes ?? []).map((q) => (
                <li key={q.id} className={`rounded-lg border p-4 ${q.status === "sent" ? "border-accent bg-amber-50" : "border-border"}`}>
                  <p className="text-2xl font-bold text-navy">{formatEgp(q.amount_cents, lang)}</p>
                  <p className="text-xs font-semibold text-muted-foreground">{(t.sreq.quoteStatus as Record<string, string>)[q.status]}</p>
                  {q.details && <p className="mt-2 whitespace-pre-line text-sm" dir="auto">{q.details}</p>}
                  {q.estimated_days && <p className="mt-1 text-sm">{t.sreq.estimatedDays}: {q.estimated_days}</p>}
                  {q.status === "sent" && open && (
                    <form action={respondQuotation} className="mt-3 flex flex-col gap-2">
                      <input type="hidden" name="lang" value={lang} /><input type="hidden" name="quotation" value={q.id} />
                      <Input name="note" maxLength={500} aria-label={t.sreq.note} placeholder={t.sreq.note} />
                      <div className="flex flex-wrap gap-2"><Button name="decision" value="accept" size="sm">{t.sreq.accept}</Button><Button name="decision" value="reject" size="sm" variant="outline">{t.sreq.reject}</Button></div>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <section className={card}>
            <h2 className="mb-3 text-lg font-bold text-navy">{t.sreq.files}</h2>
            <ul className="flex flex-col gap-2 text-sm">
              {signed.map((f) => <li key={f.id} className="flex items-center gap-2"><Paperclip size={16} aria-hidden />{f.url ? <a href={f.url} className="truncate font-medium text-navy underline" dir="auto">{f.original_name}</a> : <span>{f.original_name}</span>}</li>)}
            </ul>
            {open && signed.length < MAX_ATTACHMENTS && <AddFile requestId={r.id} t={t} />}
          </section>
          {CUSTOMER_CANCELLABLE.includes(r.status) && (
            <form action={cancelServiceRequest}><input type="hidden" name="lang" value={lang} /><input type="hidden" name="id" value={r.id} /><Button variant="outline">{t.sreq.cancel}</Button></form>
          )}
        </aside>
      </Container>
    </>
  );
}
