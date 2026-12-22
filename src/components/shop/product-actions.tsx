"use client";
import { useEffect, useState } from "react";
import { Check, Heart, Minus, Plus, ShoppingCart } from "lucide-react";
import { cartActions, favActions, useFavorites } from "@/lib/shop/stores";
import { btn } from "@/components/ui/button";

export function AddToCartButton({ productId, qty, disabled, labels, className = "", size = "md" }: {
  productId: string; qty: number; disabled?: boolean; labels: { add: string; added: string; out: string }; className?: string; size?: "sm" | "md" | "lg";
}) {
  const [done, setDone] = useState(false);
  useEffect(() => { if (!done) return; const t = setTimeout(() => setDone(false), 1600); return () => clearTimeout(t); }, [done]);
  return (
    <button type="button" disabled={disabled} className={btn(done ? "accent" : "primary", size, `w-full ${className}`)}
      onClick={() => { cartActions.add(productId, qty); setDone(true); }}>
      {disabled ? labels.out : done ? (<><Check size={18} aria-hidden />{labels.added}</>) : (<><ShoppingCart size={18} aria-hidden />{labels.add}</>)}
    </button>
  );
}

export function FavoriteButton({ productId, labels }: { productId: string; labels: { add: string; remove: string } }) {
  const favs = useFavorites();
  const on = favs.includes(productId);
  return (
    <button type="button" aria-pressed={on} aria-label={on ? labels.remove : labels.add} onClick={() => favActions.toggle(productId)}
      className="flex size-10 items-center justify-center rounded-full bg-white/90 text-navy shadow-card transition-colors hover:bg-white">
      <Heart size={20} className={on ? "fill-danger text-danger" : ""} />
    </button>
  );
}

export function QtyStepper({ value, min = 1, step = 1, onChange, label }: { value: number; min?: number; step?: number; onChange: (n: number) => void; label: string }) {
  const clamp = (n: number) => Math.max(min, Math.min(10000, n));
  return (
    <div className="inline-flex h-11 items-center rounded-lg border border-border bg-white" role="group" aria-label={label}>
      <button type="button" className="flex size-11 items-center justify-center text-navy hover:bg-sky-50 disabled:opacity-40" aria-label="−" disabled={value <= min} onClick={() => onChange(clamp(value - step))}><Minus size={16} /></button>
      <input inputMode="numeric" aria-label={label} value={value} onChange={(e) => { const n = parseInt(e.target.value.replace(/\D/g, ""), 10); if (!Number.isNaN(n)) onChange(clamp(n)); }}
        className="h-full w-14 border-x border-border text-center text-sm font-semibold focus:outline-none" dir="ltr" />
      <button type="button" className="flex size-11 items-center justify-center text-navy hover:bg-sky-50" aria-label="+" onClick={() => onChange(clamp(value + step))}><Plus size={16} /></button>
    </div>
  );
}

export function ProductBuyBox({ productId, min, step, disabled, labels }: {
  productId: string; min: number; step: number; disabled: boolean; labels: { qty: string; add: string; added: string; out: string };
}) {
  const [qty, setQty] = useState(min);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <QtyStepper value={qty} min={min} step={step} onChange={setQty} label={labels.qty} />
      <div className="min-w-48 flex-1"><AddToCartButton productId={productId} qty={qty} disabled={disabled} labels={labels} size="lg" /></div>
    </div>
  );
}
