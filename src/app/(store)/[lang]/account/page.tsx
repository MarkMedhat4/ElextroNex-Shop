import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AddressForm, ProfileForm } from "@/components/shop/auth-forms";
import { logoutAction, deleteAddressAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { orderStatusLabel, paymentStatusLabel } from "@/lib/shop/labels";
import { formatEgp } from "@/lib/money";

export default async function AccountPage({ params }: PageProps<"/[lang]/account">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await getUser();
  if (!user) redirect(`/${lang}/account/login`);
  const t = getDictionary(lang);
  const sb = await createClient();
  const [{ data: profile }, { data: addresses }, { data: orders }] = await Promise.all([
    sb.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle(),
    sb.from("customer_addresses").select("*").order("created_at"),
    sb.from("orders").select("id,order_no,status,payment_status,total_cents,created_at").order("created_at", { ascending: false }).limit(50),
  ]);
  const card = "rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card";
  return (
    <>
      <PageHeader title={t.account.title} subtitle={user.email ?? undefined} />
      <Container className="grid gap-8 py-10 lg:grid-cols-2">
        <section className={`${card} lg:col-span-2`}>
          <h2 className="mb-4 text-xl font-bold text-navy">{t.account.orders}</h2>
          {!orders?.length ? <p className="text-muted-foreground">{t.account.noOrders}</p> : (
            <ul className="divide-y divide-border">
              {orders.map((o) => (
                <li key={o.id}><Link href={`/${lang}/account/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-sky-50">
                  <span><span className="font-semibold text-navy" dir="ltr">{o.order_no}</span><span className="block text-xs text-muted-foreground">{new Date(o.created_at).toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB")}</span></span>
                  <span className="flex flex-wrap items-center gap-2"><StatusBadge status={o.status} label={orderStatusLabel(t, o.status)} /><StatusBadge status={o.payment_status} label={paymentStatusLabel(t, o.payment_status)} /><span className="font-bold text-navy">{formatEgp(o.total_cents, lang)}</span></span>
                </Link></li>
              ))}
            </ul>
          )}
        </section>
        <section className={card}><h2 className="mb-4 text-xl font-bold text-navy">{t.account.profile}</h2><ProfileForm lang={lang} t={t} defaults={{ full_name: profile?.full_name ?? "", phone: profile?.phone ?? "" }} /></section>
        <section className={card}>
          <h2 className="mb-4 text-xl font-bold text-navy">{t.account.addresses}</h2>
          <ul className="mb-6 flex flex-col gap-3">
            {(addresses ?? []).map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-3 rounded-lg border border-border p-3 text-sm">
                <div><p className="font-semibold">{a.label} {a.is_default && <span className="text-xs text-sky">({t.account.defaultAddress})</span>}</p><p className="text-muted-foreground">{a.first_name} {a.last_name}, {a.street}, {a.city}, {a.governorate}</p></div>
                <form action={deleteAddressAction}><input type="hidden" name="lang" value={lang} /><input type="hidden" name="id" value={a.id} /><Button size="sm" variant="ghost">{t.common.remove}</Button></form>
              </li>
            ))}
          </ul>
          <AddressForm lang={lang} t={t} />
        </section>
        <form action={logoutAction}><input type="hidden" name="lang" value={lang} /><Button variant="outline">{t.account.logout}</Button></form>
      </Container>
    </>
  );
}
