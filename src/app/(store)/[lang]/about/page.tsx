import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { ButtonLink } from "@/components/ui/button";

export default async function AboutPage({ params }: PageProps<"/[lang]/about">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (
    <>
      <PageHeader title={t.about.title} subtitle={t.brand.slogan} />
      <Container className="max-w-3xl py-10 md:py-14">
        <p className="text-lg text-muted-foreground">{t.about.p1}</p>
        <p className="mt-4 text-lg text-muted-foreground">{t.about.p2}</p>
        <p className="mt-4 text-lg text-muted-foreground">{t.about.mission}</p>
        <h2 className="mb-3 mt-10 text-xl font-bold text-navy">{t.about.offerTitle}</h2>
        <ul className="grid gap-2 sm:grid-cols-2">{t.about.offers.map((v) => <li key={v} className="rounded-lg border border-border bg-white px-4 py-3 font-medium text-navy">{v}</li>)}</ul>
        <ul className="mt-8 flex flex-col gap-3">{t.about.values.map((v) => <li key={v} className="flex items-start gap-3"><Check className="mt-1 size-5 shrink-0 text-success" aria-hidden /><span>{v}</span></li>)}</ul>
        <p className="mt-8 font-semibold text-navy">{t.about.founder}</p>
        <div className="mt-8 flex flex-wrap gap-3"><ButtonLink href={`/${lang}/products`}>{t.common.shopNow}</ButtonLink><ButtonLink href={`/${lang}/services`} variant="outline">{t.nav.services}</ButtonLink><ButtonLink href={`/${lang}/contact`} variant="outline">{t.nav.contact}</ButtonLink></div>
      </Container>
    </>
  );
}
