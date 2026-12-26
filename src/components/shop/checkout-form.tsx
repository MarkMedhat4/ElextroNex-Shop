"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { placeOrder } from "@/app/actions/orders";
import { quoteCoupon } from "@/app/actions/cart";
import { cartActions } from "@/lib/shop/stores";
import { usePricedCart } from "./cart-view";
import { formatEgp } from "@/lib/money";
import { EGYPT_GOVERNORATES, productName } from "@/lib/shop/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/fields";
import { Button, ButtonLink } from "@/components/ui/button";

interface Defaults { first_name: string; last_name: string; phone: string; email: string; street: string; city: string; governorate: string }
interface Ship { standard_fee_cents: number; free_governorates: string[] }

export function CheckoutForm({ lang, t, loggedIn, defaults, shipping }: { lang: Locale; t: Dictionary; loggedIn: boolean; defaults: Defaults; shipping: Ship }) {
  const router = useRouter();
  const { lines, subtotal_cents, cart, loading } = usePricedCart();
  const [form, setForm] = useState({ ...defaults, company: "", apartment: "", notes: "" });
  const [method, setMethod] = useState<"instapay" | "orange_cash">("instapay");
  const [step, setStep] = useState<"form" | "review">("form");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount_cents: number; for: number } | null>(null);
  const [couponMsg, setCouponMsg] = useState<string | null>(null);
  const [checking, startCheck] = useTransition();
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const shipFee = useMemo(() => (!form.governorate ? null : shipping.free_governorates.map((g) => g.toLowerCase()).includes(form.governorate.toLowerCase()) ? 0 : shipping.standard_fee_cents), [form.governorate, shipping]);
  const valid = lines.filter((l) => l.product && l.available);
  const hasIssue = lines.length > 0 && valid.length !== lines.length;

  if (!cart.length) return <div className="rounded-[var(--radius-card)] border border-dashed border-border p-12 text-center"><p className="mb-6 text-muted-foreground">{t.cart.empty}</p><ButtonLink href={`/${lang}/products`}>{t.cart.emptyCta}</ButtonLink></div>;
  if (!loggedIn) return <Alert kind="info"><p className="mb-3">{t.checkout.loginRequired}</p><ButtonLink href={`/${lang}/account/login?next=${encodeURIComponent(`/${lang}/checkout`)}`}>{t.common.signIn}</ButtonLink></Alert>;

  const required: (keyof typeof form)[] = ["first_name", "last_name", "street", "city", "governorate", "phone", "email"];
  const goReview = (e: React.FormEvent) => {
    e.preventDefault();
    const fe: Record<string, string> = {};
    required.forEach((k) => { if (!form[k].trim()) fe[k] = t.common.required; });
    setFieldErrors(fe);
    if (!Object.keys(fe).length) { setError(null); setStep("review"); window.scrollTo({ top: 0, behavior: "smooth" }); }
  };
  const confirm = () => start(async () => {
    setError(null);
    const res = await placeOrder({ lang, lines: valid.map((l) => ({ id: l.id, qty: l.qty })), method, shipping: { ...form, country: "Egypt" }, ...(applied && { coupon: applied.code }) });
    if (!res.ok) { setError(res.message); if (res.fieldErrors) { setFieldErrors(res.fieldErrors); setStep("form"); } return; }
    cartActions.clear();
    router.push(`/${lang}/account/orders/${res.orderId}?new=1`);
  });

  // A quote only counts while the cart it was made for is unchanged.
  const applied = coupon && coupon.for === subtotal_cents ? coupon : null;
  const discount = applied?.discount_cents ?? 0;
  const total = shipFee === null ? null : subtotal_cents - discount + shipFee;
  const applyCoupon = () => startCheck(async () => {
    setCouponMsg(null);
    const res = await quoteCoupon({ lang, code, lines: valid.map((l) => ({ id: l.id, qty: l.qty })) });
    if (res.ok) setCoupon({ code: res.code, discount_cents: res.discount_cents, for: subtotal_cents });
    else { setCoupon(null); setCouponMsg(res.message); }
  });
  const summary = (
    <aside className="h-fit rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card lg:sticky lg:top-24">
      <h2 className="mb-4 text-lg font-bold text-navy">{t.checkout.summary}</h2>
      <ul className="mb-4 flex flex-col gap-2 text-sm">
        {lines.map((l) => l.product && <li key={l.id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{productName(l.product, lang)} × {l.qty}</span><span className="font-medium">{formatEgp(l.line_total_cents, lang)}</span></li>)}
      </ul>
      <div className="mb-4 border-t border-border pt-4">
        <label htmlFor="c_code" className="text-sm font-medium">{t.coupon.label}</label>
        <div className="mt-1.5 flex gap-2">
          <Input id="c_code" value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); applyCoupon(); } }} maxLength={30} dir="ltr" className="uppercase" />
          <Button type="button" variant="outline" disabled={checking || !code.trim() || !valid.length} onClick={applyCoupon}>{t.coupon.apply}</Button>
        </div>
        {couponMsg && <p role="alert" className="mt-1.5 text-xs font-medium text-danger">{couponMsg}</p>}
        {applied && <p role="status" className="mt-1.5 text-xs font-medium text-success">{t.coupon.applied}: <bdi>{applied.code}</bdi></p>}
      </div>
      <dl className="flex flex-col gap-2 border-t border-border pt-4 text-sm">
        <div className="flex justify-between"><dt>{t.common.subtotal}</dt><dd>{formatEgp(subtotal_cents, lang)}</dd></div>
        {discount > 0 && <div className="flex justify-between text-success"><dt>{t.common.discount}</dt><dd>−{formatEgp(discount, lang)}</dd></div>}
        <div className="flex justify-between"><dt>{t.common.delivery}</dt><dd>{shipFee === null ? "—" : shipFee === 0 ? t.common.free : formatEgp(shipFee, lang)}</dd></div>
        <div className="flex justify-between border-t border-border pt-3 text-base font-bold text-navy"><dt>{t.common.total}</dt><dd>{formatEgp(total ?? subtotal_cents - discount, lang)}</dd></div>
      </dl>
      <p className="mt-3 text-xs text-muted-foreground">{t.checkout.asksAswan}</p>
    </aside>
  );
  const notice = (
    <div className="rounded-[var(--radius-card)] border border-accent/60 bg-amber-50 p-5" dir="rtl" lang="ar">
      <h3 className="mb-2 font-bold text-navy">إشعار الشحن</h3>
      <p className="whitespace-pre-line text-sm leading-7 text-foreground">{t.shippingNotice}</p>
    </div>
  );

  if (step === "review") {
    return (
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-5">
          <h2 className="text-xl font-bold text-navy">{t.checkout.review}</h2>
          {error && <Alert kind="error">{error}</Alert>}
          {hasIssue && <Alert kind="error">{t.cart.changed}</Alert>}
          <dl className="grid gap-3 rounded-[var(--radius-card)] border border-border bg-white p-5 text-sm sm:grid-cols-2">
            {([["firstName", `${form.first_name} ${form.last_name}`], ["phone", form.phone], ["email", form.email], ["state", `${form.governorate}`], ["street", `${form.street}${form.apartment ? `, ${form.apartment}` : ""}, ${form.city}`], ["paymentMethod", method === "instapay" ? t.checkout.instapay : t.checkout.orangeCash]] as const).map(([k, v]) => (
              <div key={k}><dt className="text-xs text-muted-foreground">{k === "firstName" ? t.common.fullName : (t.checkout as Record<string, string>)[k] ?? t.common.phone}</dt><dd className="font-medium" dir="auto">{v}</dd></div>
            ))}
          </dl>
          {notice}
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => { setError(null); setStep("form"); }}>{t.common.back}</Button>
            <Button size="lg" disabled={pending || hasIssue || loading || shipFee === null} onClick={confirm}>{pending ? t.checkout.placing : t.checkout.confirm}</Button>
          </div>
        </div>
        {summary}
      </div>
    );
  }
  const fe = (k: string) => fieldErrors[k];
  return (
    <form onSubmit={goReview} noValidate className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-6">
        {error && <Alert kind="error">{error}</Alert>}
        <section className="rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
          <h2 className="mb-5 text-xl font-bold text-navy">{t.checkout.billing}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={`${t.checkout.firstName} *`} htmlFor="c_fn" error={fe("first_name")}><Input id="c_fn" value={form.first_name} onChange={set("first_name")} autoComplete="given-name" /></Field>
            <Field label={`${t.checkout.lastName} *`} htmlFor="c_ln" error={fe("last_name")}><Input id="c_ln" value={form.last_name} onChange={set("last_name")} autoComplete="family-name" /></Field>
            <div className="sm:col-span-2"><Field label={t.checkout.company} htmlFor="c_co"><Input id="c_co" value={form.company} onChange={set("company")} autoComplete="organization" /></Field></div>
            <div className="sm:col-span-2"><Field label={t.checkout.country} htmlFor="c_cn"><Input id="c_cn" value={lang === "ar" ? "مصر" : "Egypt"} readOnly disabled /></Field></div>
            <div className="sm:col-span-2"><Field label={`${t.checkout.street} *`} htmlFor="c_st" error={fe("street")}><Input id="c_st" value={form.street} onChange={set("street")} autoComplete="address-line1" /></Field></div>
            <div className="sm:col-span-2"><Field label={t.checkout.apartment} htmlFor="c_ap"><Input id="c_ap" value={form.apartment} onChange={set("apartment")} autoComplete="address-line2" /></Field></div>
            <Field label={`${t.checkout.city} *`} htmlFor="c_ci" error={fe("city")}><Input id="c_ci" value={form.city} onChange={set("city")} autoComplete="address-level2" /></Field>
            <Field label={`${t.checkout.state} *`} htmlFor="c_gv" error={fe("governorate")}>
              <Select id="c_gv" value={form.governorate} onChange={set("governorate")}>
                <option value="">—</option>{EGYPT_GOVERNORATES.map((g) => <option key={g.en} value={g.en}>{lang === "ar" ? g.ar : g.en}</option>)}
              </Select>
            </Field>
            <Field label={`${t.checkout.phone} *`} htmlFor="c_ph" error={fe("phone")}><Input id="c_ph" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" dir="ltr" /></Field>
            <Field label={`${t.checkout.email} *`} htmlFor="c_em" error={fe("email")}><Input id="c_em" type="email" value={form.email} onChange={set("email")} autoComplete="email" dir="ltr" /></Field>
            <div className="sm:col-span-2"><Field label={t.checkout.notes} htmlFor="c_nt"><Textarea id="c_nt" value={form.notes} onChange={set("notes")} placeholder={t.checkout.notesPh} maxLength={500} /></Field></div>
          </div>
        </section>
        <section className="rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
          <h2 className="mb-4 text-xl font-bold text-navy">{t.checkout.deliveryMethod}</h2>
          <p className="flex items-center justify-between rounded-lg border border-navy bg-sky-50 p-4 text-sm font-medium"><span>{t.checkout.aramex}</span><span className="font-bold text-navy">{shipFee === null ? "—" : shipFee === 0 ? t.common.free : formatEgp(shipFee, lang)}</span></p>
        </section>
        <section className="rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
          <h2 className="mb-4 text-xl font-bold text-navy">{t.checkout.paymentMethod}</h2>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label={t.checkout.paymentMethod}>
            {([["instapay", t.checkout.instapay], ["orange_cash", t.checkout.orangeCash]] as const).map(([v, label]) => (
              <label key={v} className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 text-sm font-semibold ${method === v ? "border-navy bg-sky-50 text-navy" : "border-border"}`}>
                <input type="radio" name="method" value={v} checked={method === v} onChange={() => setMethod(v)} className="size-4 accent-navy" />{label}
              </label>
            ))}
          </div>
        </section>
        {notice}
        <Button size="lg" disabled={loading || hasIssue} className="self-start">{t.checkout.review}</Button>
      </div>
      {summary}
    </form>
  );
}
