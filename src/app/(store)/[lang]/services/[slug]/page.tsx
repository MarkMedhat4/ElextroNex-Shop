import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, MessageCircle } from "lucide-react";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { ButtonLink, btn } from "@/components/ui/button";
import { getService, getServices } from "@/lib/services/queries";
import { formatEgp } from "@/lib/money";
import { whatsappLink } from "@/lib/business";

export async function generateMetadata({ params }: PageProps<"/[lang]/services/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!isLocale(lang)) return {};
  const s = await getService(slug);
  return s ? { title: lang === "ar" ? s.name_ar : s.name_en, description: lang === "ar" ? s.summary_ar : s.summary_en } : {};
}

export default async function ServicePage({ params }: PageProps<"/[lang]/services/[slug]">) {
  const { lang, slug } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const service = await getService(slug);
  if (!service) notFound();
  const ar = lang === "ar";
  const name = ar ? service.name_ar : service.name_en;
  const others = (await getServices()).filter((s) => s.slug !== slug);
  return (
    <>
      <PageHeader title={name} subtitle={ar ? service.summary_ar : service.summary_en} />
      <Container className="grid gap-10 py-10 md:py-14 lg:grid-cols-[1fr_340px]">
        <div>
          <p className="text-lg text-muted-foreground">{ar ? service.description_ar : service.description_en}</p>
          <h2 className="mb-4 mt-10 text-xl font-bold text-navy">{t.services.included}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {(ar ? service.features_ar : service.features_en).map((f) => <li key={f} className="flex items-start gap-3"><Check className="mt-1 size-5 shrink-0 text-success" aria-hidden /><span>{f}</span></li>)}
          </ul>
          <h2 className="mb-3 mt-10 text-xl font-bold text-navy">{t.services.other}</h2>
          <ul className="flex flex-col gap-2">{others.map((o) => <li key={o.slug}><Link className="font-medium text-navy underline underline-offset-4" href={`/${lang}/services/${o.slug}`}>{ar ? o.name_ar : o.name_en}</Link></li>)}</ul>
        </div>
        <aside className="h-fit rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
          <p className="text-2xl font-bold text-navy">{service.starting_price_cents != null ? `${t.services.startingFrom} ${formatEgp(service.starting_price_cents, lang)}` : t.services.quotedPrice}</p>
          <p className="mt-2 text-sm text-muted-foreground">{t.services.priceNote}</p>
          <ButtonLink href={`/${lang}/request-service?service=${service.slug}`} size="lg" className="mt-6 w-full">{t.services.request}</ButtonLink>
          <a href={whatsappLink(name)} target="_blank" rel="noopener noreferrer" className={btn("outline", "md", "mt-3 w-full")}><MessageCircle size={18} aria-hidden />{t.common.whatsapp}</a>
        </aside>
      </Container>
    </>
  );
}
