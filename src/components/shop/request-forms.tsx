"use client";
import { useActionState, useState } from "react";
import { submitBuyRequest, submitSellRequest } from "@/app/actions/requests";
import type { ActionResult } from "@/lib/validation/schemas";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { Alert, Field, Input, Textarea } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

type S = ActionResult | null;

export function BuySellForms({ lang, t }: { lang: Locale; t: Dictionary }) {
  const [tab, setTab] = useState<"buy" | "sell">("buy");
  const [buy, buyAction, buyPending] = useActionState<S, FormData>(submitBuyRequest, null);
  const [sell, sellAction, sellPending] = useActionState<S, FormData>(submitSellRequest, null);
  const bad = lang === "ar" ? "قيمة غير صالحة" : "Invalid value";
  const fe = (s: S, k: string) => (s && !s.ok && s.fieldErrors?.[k] ? bad : undefined);
  return (
    <div className="mx-auto max-w-2xl">
      <div role="tablist" className="mb-6 grid grid-cols-2 rounded-lg bg-sky-100 p-1">
        {(["buy", "sell"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} type="button" onClick={() => setTab(k)} className={`h-11 rounded-md text-sm font-semibold ${tab === k ? "bg-white text-navy shadow-card" : "text-muted-foreground"}`}>{k === "buy" ? t.buySell.buyTab : t.buySell.sellTab}</button>
        ))}
      </div>
      {tab === "buy" ? (
        buy?.ok ? <Alert kind="success">{t.buySell.success}</Alert> : (
          <form action={buyAction} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
            <input type="hidden" name="lang" value={lang} />
            {buy && !buy.ok && <Alert kind="error">{buy.message}</Alert>}
            <Field label={t.buySell.productName} htmlFor="b_name" error={fe(buy, "product_name")}><Input id="b_name" name="product_name" required maxLength={160} /></Field>
            <Field label={t.buySell.quantity} htmlFor="b_qty" error={fe(buy, "quantity")}><Input id="b_qty" name="quantity" type="number" min={1} defaultValue={1} required dir="ltr" /></Field>
            <Field label={t.buySell.description} htmlFor="b_desc"><Textarea id="b_desc" name="description" maxLength={1000} /></Field>
            <Field label={t.buySell.contact} htmlFor="b_contact" error={fe(buy, "contact")}><Input id="b_contact" name="contact" required maxLength={160} dir="ltr" /></Field>
            <Field label={t.buySell.university} htmlFor="b_uni"><Input id="b_uni" name="university" maxLength={160} /></Field>
            <Field label={t.buySell.image} htmlFor="b_img" error={fe(buy, "image")} hint={t.payment.uploadHint}><input id="b_img" name="image" type="file" accept="image/png,image/jpeg,image/webp" className="text-sm file:me-3 file:h-11 file:border-0 file:bg-sky-100 file:px-4 file:font-semibold file:text-navy" /></Field>
            <Button size="lg" disabled={buyPending}>{buyPending ? t.common.loading : t.buySell.sendBuy}</Button>
          </form>
        )
      ) : sell?.ok ? <Alert kind="success">{t.buySell.success}</Alert> : (
        <form action={sellAction} className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
          <input type="hidden" name="lang" value={lang} />
          {sell && !sell.ok && <Alert kind="error">{sell.message}</Alert>}
          <Field label={t.buySell.productName} htmlFor="s_name" error={fe(sell, "product_name")}><Input id="s_name" name="product_name" required maxLength={160} /></Field>
          <Field label={t.buySell.description} htmlFor="s_desc"><Textarea id="s_desc" name="description" maxLength={1500} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t.buySell.quantity} htmlFor="s_qty" error={fe(sell, "quantity")}><Input id="s_qty" name="quantity" type="number" min={1} defaultValue={1} required dir="ltr" /></Field>
            <Field label={t.buySell.askingPrice} htmlFor="s_price" error={fe(sell, "asking_price")}><Input id="s_price" name="asking_price" type="number" min={0} step="0.01" dir="ltr" /></Field>
          </div>
          <Field label={t.buySell.contact} htmlFor="s_contact" error={fe(sell, "contact")}><Input id="s_contact" name="contact" required maxLength={160} dir="ltr" /></Field>
          <Field label={t.buySell.images} htmlFor="s_img" error={fe(sell, "images")} hint={t.payment.uploadHint}><input id="s_img" name="images" type="file" multiple accept="image/png,image/jpeg,image/webp" className="text-sm file:me-3 file:h-11 file:border-0 file:bg-sky-100 file:px-4 file:font-semibold file:text-navy" /></Field>
          <Button size="lg" disabled={sellPending}>{sellPending ? t.common.loading : t.buySell.sendSell}</Button>
        </form>
      )}
    </div>
  );
}
