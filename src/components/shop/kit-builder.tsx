"use client";
import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { kitActions, cartActions, useKit } from "@/lib/shop/stores";
import { getProductsByIds, searchForKit } from "@/app/actions/cart";
import { formatEgp } from "@/lib/money";
import { productName, isAvailable, type Product } from "@/lib/shop/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { Button, ButtonLink } from "@/components/ui/button";
import { inputCls } from "@/components/ui/fields";
import { QtyStepper } from "./product-actions";
import { unitLabel } from "./product-card";

export function KitBuilder({ lang, t }: { lang: Locale; t: Dictionary }) {
  const kit = useKit();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [kitProducts, setKitProducts] = useState<Record<string, Product>>({});
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => { searchForKit(q).then((r) => live && setResults(r)); }, 200);
    return () => { live = false; clearTimeout(timer); };
  }, [q]);

  const key = kit.map((l) => l.id).join(",");
  useEffect(() => {
    let live = true;
    if (!kit.length) return;
    getProductsByIds(kit.map((l) => l.id)).then((r) => live && setKitProducts(Object.fromEntries(r.map((p) => [p.id, p]))));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const rows = kit.map((l) => ({ ...l, p: kitProducts[l.id] })).filter((r) => r.p);
  const subtotal = rows.reduce((s, r) => s + r.p.price_cents * r.qty, 0);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <section aria-label={t.kit.search}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.kit.search} aria-label={t.kit.search} className={inputCls} maxLength={60} />
        <ul className="mt-4 flex flex-col gap-2">
          {results.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-white p-3">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-navy">{productName(p, lang)}</p><p className="text-xs text-muted-foreground">{formatEgp(p.price_cents, lang)} / {unitLabel(p, t)}</p></div>
              <Button size="sm" variant="outline" disabled={!isAvailable(p)} onClick={() => kitActions.add(p.id, p.min_qty)}><Plus size={16} aria-hidden />{t.kit.add}</Button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label={t.kit.selected} className="h-fit rounded-[var(--radius-card)] border border-border bg-white p-5 shadow-card">
        <h2 className="mb-4 text-lg font-bold text-navy">{t.kit.selected}</h2>
        {!rows.length ? <p className="text-sm text-muted-foreground">{t.kit.empty}</p> : (
          <>
            <ul className="flex flex-col divide-y divide-border">
              {rows.map(({ id, qty, p }) => (
                <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{productName(p, lang)}</p><p className="text-xs text-muted-foreground">{formatEgp(p.price_cents, lang)}</p></div>
                  <QtyStepper value={qty} min={p.min_qty} step={p.qty_step} onChange={(n) => kitActions.setQty(id, n)} label={t.common.qty} />
                  <span className="w-20 text-end text-sm font-bold text-navy">{formatEgp(p.price_cents * qty, lang)}</span>
                  <button type="button" aria-label={t.common.remove} onClick={() => kitActions.remove(id)} className="text-muted-foreground hover:text-danger"><Trash2 size={18} /></button>
                </li>
              ))}
            </ul>
            <dl className="mt-4 flex justify-between border-t border-border pt-4 text-base"><dt className="font-semibold">{t.common.total}</dt><dd className="font-bold text-navy">{formatEgp(subtotal, lang)}</dd></dl>
            <div className="mt-5 flex flex-col gap-2">
              <Button size="lg" onClick={() => { cartActions.addMany(kit); setAdded(true); }}>{t.kit.addKit}</Button>
              {added && <ButtonLink href={`/${lang}/cart`} variant="accent">{t.nav.cart}</ButtonLink>}
              <Button variant="ghost" onClick={() => { kitActions.clear(); setAdded(false); }}>{t.kit.clear}</Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
