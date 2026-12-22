import Image from "next/image";
import Link from "next/link";
import { Cpu } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { formatEgp } from "@/lib/money";
import { isAvailable, productImageUrl, productName, type Product } from "@/lib/shop/types";
import { AddToCartButton, FavoriteButton } from "./product-actions";

export function unitLabel(p: Pick<Product, "unit" | "pack_size">, t: Dictionary) {
  const u = t.units[p.unit];
  return p.pack_size && p.unit === "pack" ? `${u} (${p.pack_size})` : u;
}

export function ProductCard({ product, lang, t }: { product: Product; lang: Locale; t: Dictionary }) {
  const img = productImageUrl(product.main_image_path);
  const name = productName(product, lang);
  const ok = isAvailable(product);
  return (
    <article className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-white shadow-card transition-shadow hover:shadow-pop">
      <div className="relative aspect-square bg-sky-50">
        <Link href={`/${lang}/products/${product.slug}`} aria-label={name} className="absolute inset-0 flex items-center justify-center">
          {img ? <Image src={img} alt={name} fill sizes="(min-width:1024px) 22vw, (min-width:640px) 33vw, 50vw" className="object-contain p-4" />
               : <Cpu className="size-12 text-sky/60" aria-hidden />}
        </Link>
        <div className="absolute end-2 top-2"><FavoriteButton productId={product.id} labels={{ add: t.products.addFavorite, remove: t.products.removeFavorite }} /></div>
        {!ok && <span className="absolute start-2 top-2 rounded-full bg-navy px-2.5 py-1 text-xs font-semibold text-white">{t.common.outOfStock}</span>}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4 md:p-5">
        <div className="flex-1">
          {product.categories && <p className="mb-1 text-xs font-medium text-sky">{lang === "ar" ? product.categories.name_ar : product.categories.name_en}</p>}
          <h3 className="line-clamp-2 text-[0.95rem] font-semibold leading-snug text-navy"><Link href={`/${lang}/products/${product.slug}`} className="hover:underline">{name}</Link></h3>
          <p className="mt-1 text-xs text-muted-foreground" dir="ltr">{product.sku}</p>
        </div>
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="text-lg font-bold text-navy">{formatEgp(product.price_cents, lang)}</p>
            <p className="text-xs text-muted-foreground">{t.common.perUnit} {unitLabel(product, t)}</p>
          </div>
        </div>
        <AddToCartButton productId={product.id} qty={product.min_qty} disabled={!ok} labels={{ add: t.common.addToCart, added: t.common.added, out: t.common.outOfStock }} />
      </div>
    </article>
  );
}

export function ProductGrid({ products, lang, t }: { products: Product[]; lang: Locale; t: Dictionary }) {
  return (
    <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
      {products.map((p) => <ProductCard key={p.id} product={p} lang={lang} t={t} />)}
    </div>
  );
}
