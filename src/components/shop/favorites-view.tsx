"use client";
import { useEffect, useState } from "react";
import { useFavorites } from "@/lib/shop/stores";
import { getProductsByIds } from "@/app/actions/cart";
import type { Product } from "@/lib/shop/types";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { ProductGrid } from "./product-card";
import { ButtonLink } from "@/components/ui/button";

export function FavoritesView({ lang, t }: { lang: Locale; t: Dictionary }) {
  const ids = useFavorites();
  const [items, setItems] = useState<Product[]>([]);
  const key = ids.join(",");
  useEffect(() => {
    let live = true;
    if (!ids.length) return;
    getProductsByIds(ids).then((r) => live && setItems(r));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (!ids.length) return <div className="rounded-[var(--radius-card)] border border-dashed border-border p-12 text-center"><p className="mb-6 text-muted-foreground">{t.favorites.empty}</p><ButtonLink href={`/${lang}/products`}>{t.common.shopNow}</ButtonLink></div>;
  return <><p className="mb-6 text-sm text-muted-foreground">{t.favorites.loginHint}</p><ProductGrid products={items.filter((p) => ids.includes(p.id))} lang={lang} t={t} /></>;
}
