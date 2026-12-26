import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Boxes, GraduationCap, MessageCircle, PackageCheck, Truck, Wallet } from "lucide-react";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { ButtonLink } from "@/components/ui/button";
import { Container, Section, SectionHeader } from "@/components/ui/section";
import { ProductGrid } from "@/components/shop/product-card";
import { getCategories, getProductsByCategory, listProducts } from "@/lib/shop/queries";
import { BUSINESS, whatsappLink } from "@/lib/business";
import { ServiceGrid } from "@/components/services/service-grid";
import { getServices } from "@/lib/services/queries";

const ROWS = ["electronic-components", "microcontrollers-boards", "sensors", "modules-displays", "robotics-kits"] as const;

export default async function HomePage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const [services, cats, featured, newest, best, ...rows] = await Promise.all([
    getServices(), getCategories(), listProducts({ featured: true, limit: 4 }), listProducts({ limit: 4 }), listProducts({ sort: "sold_count", limit: 4 }),
    ...ROWS.map((s) => getProductsByCategory(s, 4)),
  ]);
  const bestSellers = best.filter((p) => p.sold_count > 0);
  const icons = [PackageCheck, Wallet, Boxes, Truck];

  return (
    <>
      <section className="circuit-bg border-b border-border">
        <Container className="grid items-center gap-10 py-14 md:grid-cols-2 md:py-24">
          <div className="reveal">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-navy"><GraduationCap size={16} aria-hidden />{t.home.eyebrow}</p>
            <h1 className="text-[clamp(2.25rem,4.5vw+0.5rem,4rem)] font-bold leading-[1.1] text-navy">{t.home.heroTitle}</h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">{t.home.heroText}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink href={`/${lang}/products`} size="lg">{t.common.shopNow}</ButtonLink>
              <ButtonLink href={`/${lang}/categories`} size="lg" variant="outline">{t.common.explore}</ButtonLink>
              <ButtonLink href={`/${lang}/services`} size="lg" variant="ghost">{t.nav.services}</ButtonLink>
            </div>
          </div>
          <div className="reveal mx-auto w-full max-w-md">
            <div className="rounded-3xl border border-border bg-logo p-6 shadow-pop md:p-8">
              <Image src="/logo.png" alt="ElectroNex — YOUR PROJECT • OUR SUPPLY" width={302} height={253} priority className="mx-auto h-auto w-full max-w-72" />
            </div>
          </div>
        </Container>
      </section>

      <Section>
        <SectionHeader title={t.home.categories} action={<Link href={`/${lang}/categories`} className="text-sm font-semibold text-navy hover:underline">{t.common.viewAll}</Link>} />
        <ul className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-5">
          {cats.filter((c) => !c.parent_id).map((c) => (
            <li key={c.id}>
              <Link href={`/${lang}/products?category=${c.slug}`} className="flex h-full flex-col justify-between gap-6 rounded-[var(--radius-card)] border border-border bg-white p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-sky hover:shadow-pop">
                <span className="font-semibold leading-snug text-navy">{lang === "ar" ? c.name_ar : c.name_en}</span>
                <span className="text-xs text-muted-foreground">{c.count} {t.categoriesPage.items}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section tone="muted">
        <SectionHeader title={t.services.title} text={t.services.subtitle} action={<Link href={`/${lang}/services`} className="text-sm font-semibold text-navy hover:underline">{t.common.viewAll}</Link>} />
        <ServiceGrid services={services} lang={lang} t={t} />
      </Section>

      {([[t.home.featured, featured], [t.home.newArrivals, newest], [t.home.bestSellers, bestSellers]] as const).map(([title, list], i) =>
        list.length ? (
          <Section key={title} tone={i % 2 === 0 ? "muted" : "plain"}>
            <SectionHeader title={title} action={<Link href={`/${lang}/products`} className="text-sm font-semibold text-navy hover:underline">{t.common.viewAll}</Link>} />
            <ProductGrid products={list} lang={lang} t={t} />
          </Section>
        ) : null
      )}

      {ROWS.map((slug, i) => {
        const list = rows[i];
        const cat = cats.find((c) => c.slug === slug);
        if (!list.length || !cat) return null;
        return (
          <Section key={slug} tone={i % 2 === 0 ? "plain" : "muted"}>
            <SectionHeader title={lang === "ar" ? cat.name_ar : cat.name_en} action={<Link href={`/${lang}/products?category=${slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-navy hover:underline">{t.common.viewAll}<ArrowRight size={16} className="rtl:rotate-180" aria-hidden /></Link>} />
            <ProductGrid products={list} lang={lang} t={t} />
          </Section>
        );
      })}

      <Section tone="muted">
        <SectionHeader title={t.home.whyTitle} />
        <ul className="grid gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-4">
          {t.home.why.map((w, i) => {
            const Icon = icons[i];
            return (
              <li key={w.t} className="rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
                <span className="mb-4 flex size-11 items-center justify-center rounded-lg bg-sky-100 text-navy"><Icon size={22} aria-hidden /></span>
                <h3 className="font-semibold text-navy">{w.t}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{w.d}</p>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section tone="navy">
        <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
          <div>
            <h2 className="text-[clamp(1.625rem,2vw+1rem,2.25rem)] font-bold">{t.home.kitTitle}</h2>
            <p className="mt-3 max-w-2xl text-white/85">{t.home.kitText}</p>
          </div>
          <ButtonLink href={`/${lang}/kit`} variant="accent" size="lg">{t.home.kitCta}</ButtonLink>
        </div>
      </Section>

      <Section>
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <SectionHeader title={t.about.title} />
            <p className="text-muted-foreground">{t.about.p1}</p>
            <p className="mt-4 text-muted-foreground">{t.about.p2}</p>
            <ButtonLink href={`/${lang}/about`} variant="outline" className="mt-6">{t.nav.about}</ButtonLink>
          </div>
          <div id="contact" className="rounded-[var(--radius-card)] border border-border bg-sky-50 p-6 md:p-8">
            <h2 className="text-2xl font-bold text-navy">{t.home.contactTitle}</h2>
            <p className="mt-3 text-muted-foreground">{t.home.contactText}</p>
            <a href={whatsappLink(lang === "ar" ? "مرحباً ElectroNex، أريد الاستفسار عن مكوّنات مشروعي." : "Hello ElectroNex, I'd like to ask about components for my project.")} target="_blank" rel="noopener noreferrer"
              className="mt-6 inline-flex h-12 items-center gap-2 rounded-lg bg-navy px-6 font-semibold text-white hover:bg-navy-700">
              <MessageCircle size={20} aria-hidden />{t.common.whatsapp}<span dir="ltr" className="text-white/80">{BUSINESS.whatsappDisplay}</span>
            </a>
          </div>
        </div>
      </Section>
    </>
  );
}
