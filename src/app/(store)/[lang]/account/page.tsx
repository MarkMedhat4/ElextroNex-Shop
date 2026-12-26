import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { AccountNav } from "@/components/account/nav";
import { OrderList, RequestList, type OrderRow, type RequestRow } from "@/components/account/lists";
import { signedInUser } from "@/lib/shop/account";
import { createClient } from "@/lib/supabase/server";
import { getStatuses } from "@/lib/services/queries";
import { logoutAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

export default async function AccountPage({ params }: PageProps<"/[lang]/account">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await signedInUser(lang, "/account");
  const t = getDictionary(lang);
  const sb = await createClient();
  const [{ data: orders }, { data: requests }, statuses] = await Promise.all([
    sb.from("orders").select("id,order_no,status,payment_status,total_cents,created_at").order("created_at", { ascending: false }).limit(5),
    sb.from("service_requests").select("id,request_no,title,status,created_at,service_name_en,service_name_ar").order("created_at", { ascending: false }).limit(5),
    getStatuses(),
  ]);
  const card = "rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card";
  const more = "text-sm font-semibold text-navy underline underline-offset-4";
  return (
    <>
      <PageHeader title={t.account.title} subtitle={user.email ?? undefined} />
      <AccountNav lang={lang} t={t} active="overview" />
      <Container className="flex flex-col gap-6 py-10">
        <section className={card}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold text-navy">{t.account.orders}</h2><Link href={`/${lang}/account/orders`} className={more}>{t.account2.viewOrders}</Link></div>
          <OrderList orders={(orders ?? []) as OrderRow[]} lang={lang} t={t} />
        </section>
        <section className={card}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold text-navy">{t.sreq.mine}</h2><Link href={`/${lang}/account/requests`} className={more}>{t.account2.viewRequests}</Link></div>
          <RequestList requests={(requests ?? []) as RequestRow[]} statuses={statuses} lang={lang} t={t} />
        </section>
        <form action={logoutAction}><input type="hidden" name="lang" value={lang} /><Button variant="outline">{t.account.logout}</Button></form>
      </Container>
    </>
  );
}
