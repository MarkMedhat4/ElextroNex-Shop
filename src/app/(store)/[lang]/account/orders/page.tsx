import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { AccountNav } from "@/components/account/nav";
import { OrderList, type OrderRow } from "@/components/account/lists";
import { signedInUser } from "@/lib/shop/account";
import { createClient } from "@/lib/supabase/server";

export default async function MyOrdersPage({ params }: PageProps<"/[lang]/account/orders">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await signedInUser(lang, "/account/orders");
  const t = getDictionary(lang);
  const sb = await createClient(); // RLS: own rows only
  const { data } = await sb.from("orders").select("id,order_no,status,payment_status,total_cents,created_at").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <PageHeader title={t.account.orders} />
      <AccountNav lang={lang} t={t} active="orders" />
      <Container className="py-10"><section className="rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card"><OrderList orders={(data ?? []) as OrderRow[]} lang={lang} t={t} /></section></Container>
    </>
  );
}
