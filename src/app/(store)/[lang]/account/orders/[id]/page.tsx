import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { FileDown } from "lucide-react";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatEgp } from "@/lib/money";
import { StatusBadge } from "@/components/ui/status-badge";
import { orderStatusLabel, paymentStatusLabel } from "@/lib/shop/labels";
import { BUSINESS, whatsappLink } from "@/lib/business";
import { ProofUpload } from "@/components/shop/proof-upload";
import { Alert } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { respondExtraShipping } from "@/app/actions/orders";
import { MessageCircle } from "lucide-react";


export default async function OrderPage({ params, searchParams }: PageProps<"/[lang]/account/orders/[id]">) {
  const { lang, id } = await params;
  if (!isLocale(lang) || !z.uuid().safeParse(id).success) notFound();
  const user = await getUser();
  if (!user) redirect(`/${lang}/account/login?next=${encodeURIComponent(`/${lang}/account/orders/${id}`)}`);
  const t = getDictionary(lang);
  const sb = await createClient(); // RLS: only the owner can read this order
  const { data: o } = await sb.from("orders").select("id,order_no,status,payment_status,payment_method,created_at,tracking_number,subtotal_cents,discount_cents,shipping_cents,extra_shipping_cents,extra_shipping_status,total_cents").eq("id", id).maybeSingle();
  if (!o) notFound();
  const [{ data: items }, { data: pay }, { count: proofs }] = await Promise.all([
    sb.from("order_items").select("*").eq("order_id", id).order("sku"),
    sb.from("payments").select("status,rejection_reason").eq("order_id", id).maybeSingle(),
    sb.from("payment_proofs").select("id", { count: "exact", head: true }).eq("order_id", id),
  ]);
  const isNew = (await searchParams).new === "1";
  const canPay = ["unpaid", "rejected"].includes(o.payment_status) && o.status !== "cancelled";
  const methodLabel = o.payment_method === "instapay" ? t.checkout.instapay : t.checkout.orangeCash;
  const card = "rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card";
  return (
    <>
      <PageHeader title={`${t.account.orderNo} ${o.order_no}`} subtitle={new Date(o.created_at).toLocaleString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB")} />
      <Container className="grid gap-6 py-10 lg:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          {isNew && <Alert kind="success">{t.payment.placed} — {o.order_no}</Alert>}
          <section className={card}>
            <div className="mb-4 flex flex-wrap items-center gap-2"><StatusBadge status={o.status} label={orderStatusLabel(t, o.status)} /><StatusBadge status={o.payment_status} label={paymentStatusLabel(t, o.payment_status)} />{o.tracking_number && <span className="text-sm">{t.orders.tracking}: <b dir="ltr">{o.tracking_number}</b></span>}</div>
            <ul className="divide-y divide-border text-sm">
              {(items ?? []).map((it) => (
                <li key={it.id} className="flex justify-between gap-4 py-3"><span><span className="font-medium">{lang === "ar" && it.name_ar ? it.name_ar : it.name_en}</span><span className="block text-xs text-muted-foreground" dir="ltr">{it.sku} · {formatEgp(it.unit_price_cents, lang)} × {it.quantity}</span></span><span className="font-semibold">{formatEgp(it.line_total_cents, lang)}</span></li>
              ))}
            </ul>
            <dl className="mt-4 flex flex-col gap-2 border-t border-border pt-4 text-sm">
              <div className="flex justify-between"><dt>{t.common.subtotal}</dt><dd>{formatEgp(o.subtotal_cents, lang)}</dd></div>
              {o.discount_cents > 0 && <div className="flex justify-between"><dt>{t.common.discount}</dt><dd>−{formatEgp(o.discount_cents, lang)}</dd></div>}
              <div className="flex justify-between"><dt>{t.common.delivery}</dt><dd>{o.shipping_cents === 0 ? t.common.free : formatEgp(o.shipping_cents, lang)}</dd></div>
              {o.extra_shipping_status === "accepted" && <div className="flex justify-between"><dt>{t.orders.extraShipping}</dt><dd>{formatEgp(o.extra_shipping_cents, lang)}</dd></div>}
              <div className="flex justify-between border-t border-border pt-3 text-base font-bold text-navy"><dt>{t.common.total}</dt><dd>{formatEgp(o.total_cents, lang)}</dd></div>
            </dl>
          </section>
          {o.extra_shipping_status === "proposed" && (
            <section className="rounded-[var(--radius-card)] border border-accent bg-amber-50 p-6">
              <p className="font-semibold text-navy">{t.orders.extraNote}</p>
              <p className="my-2 text-2xl font-bold text-navy">{formatEgp(o.extra_shipping_cents, lang)}</p>
              <div className="flex gap-3">
                {(["yes", "no"] as const).map((a) => (
                  <form key={a} action={respondExtraShipping}><input type="hidden" name="lang" value={lang} /><input type="hidden" name="id" value={o.id} /><input type="hidden" name="accept" value={a} />
                    <Button variant={a === "yes" ? "primary" : "outline"}>{a === "yes" ? t.orders.acceptExtra : t.orders.declineExtra}</Button></form>
                ))}
              </div>
            </section>
          )}
          <section className={card} dir="rtl" lang="ar"><p className="whitespace-pre-line text-sm leading-7">{t.shippingNotice}</p></section>
        </div>
        <aside className="flex h-fit flex-col gap-6">
          <section className={card}>
            <h2 className="mb-3 text-lg font-bold text-navy">{t.payment.title}</h2>
            {o.payment_status === "paid" ? <Alert kind="success">{t.payment.approvedMsg}</Alert> : (
              <>
                <p className="mb-4 text-sm text-muted-foreground">{t.payment.instructions}</p>
                <dl className="mb-4 flex flex-col gap-2 rounded-lg bg-sky-50 p-4 text-sm">
                  <div className="flex justify-between"><dt>{t.checkout.paymentMethod}</dt><dd className="font-semibold">{methodLabel}</dd></div>
                  <div className="flex justify-between"><dt>{t.payment.recipient}</dt><dd className="font-semibold">{lang === "ar" ? BUSINESS.payment.recipientAr : BUSINESS.payment.recipientEn}</dd></div>
                  <div className="flex justify-between"><dt>{t.payment.number}</dt><dd className="font-semibold" dir="ltr">{BUSINESS.payment.number}</dd></div>
                  <div className="flex justify-between border-t border-border pt-2 text-base"><dt>{t.payment.amount}</dt><dd className="font-bold text-navy">{formatEgp(o.total_cents, lang)}</dd></div>
                </dl>
                {o.payment_status === "rejected" && <Alert kind="error">{t.payment.rejectedMsg}{pay?.rejection_reason ? ` — ${t.payment.reason}: ${pay.rejection_reason}` : ""}</Alert>}
                {o.payment_status === "pending_verification" && <Alert kind="info">{t.payment.pending} ({proofs ?? 0})</Alert>}
                {canPay && <div className="mt-4"><ProofUpload orderId={o.id} t={t} label={o.payment_status === "rejected" ? t.payment.reupload : t.payment.upload} /></div>}
              </>
            )}
          </section>
          <section className={card}>
            <a href={`/api/orders/${o.id}/invoice?lang=${lang}`} className="inline-flex items-center gap-2 font-semibold text-navy hover:underline"><FileDown size={20} aria-hidden />{t.orders.invoice}</a>
            <a href={whatsappLink(`${o.order_no}`)} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 font-semibold text-navy hover:underline"><MessageCircle size={20} aria-hidden />{t.common.whatsapp}</a>
          </section>
        </aside>
      </Container>
    </>
  );
}
