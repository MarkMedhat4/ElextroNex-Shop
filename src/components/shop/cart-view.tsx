"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Cpu, Trash2 } from "lucide-react";
import { cartActions, useCart } from "@/lib/shop/stores";
import { getCartDetails, type PricedLine } from "@/app/actions/cart";
import { formatEgp } from "@/lib/money";
import { productImageUrl, productName } from "@/lib/shop/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { QtyStepper } from "./product-actions";
import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/fields";
import { unitLabel } from "./product-card";

export function usePricedCart() {
  const cart = useCart();
  const [state, setState] = useState<{ lines: PricedLine[]; subtotal_cents: number; loading: boolean }>({ lines: [], subtotal_cents: 0, loading: true });
  const key = JSON.stringify(cart);
  useEffect(() => {
    let live = true;
    if (!cart.length) return;
    getCartDetails(cart).then((r) => live && setState({ ...r, loading: false })).catch(() => live && setState((s) => ({ ...s, loading: false })));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  // Derived: an empty cart never needs a server round-trip.
  const empty = !cart.length;
  return { lines: empty ? [] : state.lines, subtotal_cents: empty ? 0 : state.subtotal_cents, loading: empty ? false : state.loading, cart };
}

export function CartView({ lang, t }: { lang: Locale; t: Dictionary }) {
  const { lines, subtotal_cents, loading, cart } = usePricedCart();
  if (!cart.length) {
    return <div className="rounded-[var(--radius-card)] border border-dashed border-border p-12 text-center"><p className="mb-6 text-muted-foreground">{t.cart.empty}</p><ButtonLink href={`/${lang}/products`}>{t.cart.emptyCta}</ButtonLink></div>;
  }
  const hasIssue = lines.some((l) => !l.product || !l.available);
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="flex flex-col gap-4">
        {hasIssue && <Alert kind="error">{t.cart.changed}</Alert>}
        {loading && !lines.length && <p className="text-muted-foreground">{t.common.loading}</p>}
        <ul className="flex flex-col gap-4">
          {lines.map((l) => {
            const p = l.product; const img = productImageUrl(p?.main_image_path);
            return (
              <li key={l.id} className="flex gap-4 rounded-[var(--radius-card)] border border-border bg-white p-4 shadow-card">
                <div className="relative size-24 shrink-0 overflow-hidden rounded-lg bg-sky-50">{img ? <Image src={img} alt="" fill sizes="96px" className="object-contain p-2" /> : <Cpu className="m-auto mt-8 size-8 text-sky/60" aria-hidden />}</div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {p ? <Link href={`/${lang}/products/${p.slug}`} className="line-clamp-2 font-semibold text-navy hover:underline">{productName(p, lang)}</Link> : <span className="font-semibold text-danger">{t.cart.unavailable}</span>}
                      {p && <p className="text-xs text-muted-foreground"><span dir="ltr">{p.sku}</span> · {formatEgp(p.price_cents, lang)} / {unitLabel(p, t)}</p>}
                      {p && !l.available && <p className="text-xs font-semibold text-danger">{t.common.outOfStock}</p>}
                    </div>
                    <button type="button" aria-label={t.common.remove} onClick={() => cartActions.remove(l.id)} className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-red-50 hover:text-danger"><Trash2 size={18} /></button>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                    <QtyStepper value={l.qty} min={p?.min_qty ?? 1} step={p?.qty_step ?? 1} onChange={(n) => cartActions.setQty(l.id, n)} label={t.common.qty} />
                    <p className="font-bold text-navy">{p ? formatEgp(l.line_total_cents, lang) : "—"}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <aside className="h-fit rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card lg:sticky lg:top-24">
        <h2 className="mb-4 text-lg font-bold text-navy">{t.checkout.summary}</h2>
        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between"><dt>{t.common.subtotal}</dt><dd className="font-semibold">{formatEgp(subtotal_cents, lang)}</dd></div>
          <div className="flex justify-between text-muted-foreground"><dt>{t.common.delivery}</dt><dd>{t.cart.deliveryNote.split(".")[0]}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">{t.cart.deliveryNote}</p>
        <ButtonLink href={`/${lang}/checkout`} size="lg" className="mt-6 w-full" aria-disabled={hasIssue}>{t.cart.checkout}</ButtonLink>
        <ButtonLink href={`/${lang}/products`} variant="ghost" className="mt-2 w-full">{t.cart.continue}</ButtonLink>
      </aside>
    </div>
  );
}
