import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { ButtonLink } from "@/components/ui/button";
import { AccountNav } from "@/components/account/nav";
import { RequestList, type RequestRow } from "@/components/account/lists";
import { signedInUser } from "@/lib/shop/account";
import { createClient } from "@/lib/supabase/server";
import { getStatuses } from "@/lib/services/queries";

export default async function MyRequestsPage({ params }: PageProps<"/[lang]/account/requests">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await signedInUser(lang, "/account/requests");
  const t = getDictionary(lang);
  const sb = await createClient(); // RLS: own rows only
  const [{ data }, statuses] = await Promise.all([
    sb.from("service_requests").select("id,request_no,title,status,created_at,service_name_en,service_name_ar").order("created_at", { ascending: false }).limit(200),
    getStatuses(),
  ]);
  return (
    <>
      <PageHeader title={t.sreq.mine} />
      <AccountNav lang={lang} t={t} active="requests" />
      <Container className="flex flex-col gap-6 py-10">
        <section className="rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card"><RequestList requests={(data ?? []) as RequestRow[]} statuses={statuses} lang={lang} t={t} /></section>
        <ButtonLink href={`/${lang}/request-service`} className="self-start">{t.services.requestCta}</ButtonLink>
      </Container>
    </>
  );
}
