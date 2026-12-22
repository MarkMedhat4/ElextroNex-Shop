import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Cpu } from "lucide-react";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { ProductGrid, unitLabel } from "@/components/shop/product-card";
import { FavoriteButton, ProductBuyBox } from "@/components/shop/product-actions";
import { getProductBySlug, getRelated } from "@/lib/shop/queries";
import { formatEgp } from "@/lib/money";
import { isAvailable, productImageUrl, productName } from "@/lib/shop/types";

export async function generateMetadata({ params }: PageProps<"/[lang]/products/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const found = await getProductBySlug(slug);
  return found ? { title: productName(found.product, lang), description: (lang === "ar" ? found.product.description_ar : found.product.description_en) ?? undefined } : {};
}

export default async function ProductPage({ params }: PageProps<"/[lang]/products/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const found = await getProductBySlug(slug);
  if (!found) notFound();
  const { product: p, images } = found;
  const related = await getRelated(p);
  const name = productName(p, lang);
  const gallery = [p.main_image_path, ...images].filter((x, i, a): x is string => Boolean(x) && a.indexOf(x) === i).map((x) => productImageUrl(x)!).filter(Boolean);
  const desc = (lang === "ar" ? p.description_ar : p.description_en) || (lang === "ar" ? p.description_en : p.description_ar);
  const ok = isAvailable(p);
  const specs = Object.entries(p.specs ?? {});
  return (
    <>
      <Container className="py-8 md:py-12">
        <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
          <Link href={`/${lang}/products`} className="hover:text-navy">{t.products.title}</Link>
          {p.categories && <> <span aria-hidden>/</span> <Link href={`/${lang}/products?category=${p.categories.slug}`} className="hover:text-navy">{lang === "ar" ? p.categories.name_ar : p.categories.name_en}</Link></>}
        </nav>
        <div className="grid gap-8 md:grid-cols-2 md:gap-12">
          <div>
            <div className="relative aspect-square overflow-hidden rounded-[var(--radius-card)] border border-border bg-sky-50">
              {gallery[0] ? <Image src={gallery[0]} alt={name} fill priority sizes="(min-width:768px) 50vw, 100vw" className="object-contain p-6" /> : <div className="flex size-full items-center justify-center"><Cpu className="size-20 text-sky/50" aria-hidden /></div>}
            </div>
            {gallery.length > 1 && (
              <ul className="mt-3 grid grid-cols-5 gap-2">
                {gallery.slice(1, 6).map((g) => <li key={g} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-sky-50"><Image src={g} alt="" fill sizes="100px" className="object-contain p-1" /></li>)}
              </ul>
            )}
          </div>
          <div className="flex flex-col gap-5">
            <div>
              <h1 className="text-[clamp(1.5rem,2.5vw+0.75rem,2.25rem)] font-bold leading-tight text-navy">{name}</h1>
              <p className="mt-2 text-sm text-muted-foreground">{t.common.sku}: <span dir="ltr" className="font-medium text-foreground">{p.sku}</span></p>
            </div>
            <div>
              <p className="text-3xl font-bold text-navy">{formatEgp(p.price_cents, lang)}</p>
              <p className="text-sm text-muted-foreground">{t.common.perUnit} {unitLabel(p, t)}</p>
            </div>
            <p className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-sm font-semibold ${ok ? "bg-emerald-50 text-success" : "bg-red-50 text-danger"}`}>{ok ? (p.track_inventory ? t.common.inStock : t.common.available) : t.common.outOfStock}</p>
            <ProductBuyBox productId={p.id} min={p.min_qty} step={p.qty_step} disabled={!ok} labels={{ qty: t.common.qty, add: t.common.addToCart, added: t.common.added, out: t.common.outOfStock }} />
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><FavoriteButton productId={p.id} labels={{ add: t.products.addFavorite, remove: t.products.removeFavorite }} />{t.products.addFavorite}</div>
          </div>
        </div>
        <div className="mt-12 grid gap-8 md:grid-cols-2">
          <div><h2 className="mb-3 text-xl font-bold text-navy">{t.products.description}</h2><p className="whitespace-pre-line text-muted-foreground">{desc || t.products.noDescription}</p></div>
          {specs.length > 0 && (
            <div><h2 className="mb-3 text-xl font-bold text-navy">{t.products.specs}</h2>
              <dl className="divide-y divide-border rounded-[var(--radius-card)] border border-border">{specs.map(([k, v]) => <div key={k} className="grid grid-cols-2 gap-3 px-4 py-2.5 text-sm"><dt className="font-medium">{k}</dt><dd className="text-muted-foreground" dir="auto">{v}</dd></div>)}</dl>
            </div>
          )}
        </div>
      </Container>
      {related.length > 0 && <Section tone="muted"><SectionHeader title={t.products.related} /><ProductGrid products={related} lang={lang} t={t} /></Section>}
    </>
  );
}
