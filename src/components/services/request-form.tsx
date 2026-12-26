"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createServiceRequest } from "@/app/actions/services";
import { uploadAttachment } from "./upload";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES } from "@/lib/services/types";

const ACCEPT = "image/png,image/jpeg,image/webp,application/pdf";

export function RequestForm({ lang, t, services, selected, phone, defaultTitle }: {
  lang: Locale; t: Dictionary; services: { slug: string; name: string }[]; selected: string; phone: string; defaultTitle: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const fe = (k: string) => (fieldErrors[k] ? (lang === "ar" ? "قيمة غير صالحة" : "Invalid value") : undefined);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const files = fd.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    fd.delete("files");
    if (files.length > MAX_ATTACHMENTS || files.some((f) => f.size > MAX_ATTACHMENT_BYTES || !ACCEPT.includes(f.type))) { setError(t.sreq.badFile); return; }
    setError(null); setFieldErrors({});
    start(async () => {
      const res = await createServiceRequest(null, fd);
      if (!res.ok) { setError(res.message); setFieldErrors(res.fieldErrors ?? {}); return; }
      let failed = false;
      for (const f of files) failed = !(await uploadAttachment(res.id, f)) || failed;
      router.push(`/${lang}/account/requests/${res.id}?new=1${failed ? "&files=failed" : ""}`);
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
      <input type="hidden" name="lang" value={lang} />
      {error && <Alert kind="error">{error}</Alert>}
      <Field label={t.sreq.service} htmlFor="r_service" error={fe("service")}>
        <Select id="r_service" name="service" defaultValue={selected} required>{services.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</Select>
      </Field>
      <Field label={t.sreq.projectTitle} htmlFor="r_title" error={fe("title")}><Input id="r_title" name="title" required minLength={3} maxLength={160} defaultValue={defaultTitle} /></Field>
      <Field label={t.sreq.description} htmlFor="r_desc" hint={t.sreq.descriptionHint} error={fe("description")}><Textarea id="r_desc" name="description" required minLength={10} maxLength={4000} rows={7} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.sreq.contactPhone} htmlFor="r_phone" error={fe("contact_phone")}><Input id="r_phone" name="contact_phone" type="tel" required defaultValue={phone} dir="ltr" /></Field>
        <Field label={t.sreq.preferred} htmlFor="r_pref">
          <Select id="r_pref" name="preferred_contact" defaultValue="whatsapp"><option value="whatsapp">{t.sreq.whatsappOpt}</option><option value="phone">{t.sreq.phoneOpt}</option><option value="email">{t.sreq.emailOpt}</option></Select>
        </Field>
        <Field label={t.sreq.budget} htmlFor="r_budget" error={fe("budget")}><Input id="r_budget" name="budget" type="number" min={0} step="0.01" dir="ltr" /></Field>
      </div>
      <Field label={t.sreq.attachments} htmlFor="r_files" hint={t.sreq.attachmentsHint}>
        <input id="r_files" name="files" type="file" multiple accept={ACCEPT} className="text-sm file:me-3 file:h-11 file:rounded-lg file:border-0 file:bg-sky-100 file:px-4 file:font-semibold file:text-navy" />
      </Field>
      <Button size="lg" disabled={pending}>{pending ? t.sreq.sending : t.sreq.submit}</Button>
    </form>
  );
}
