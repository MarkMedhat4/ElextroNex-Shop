import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { PageHeader, Section, SectionHeader } from "@/components/ui/section";
import { ButtonLink } from "@/components/ui/button";
import { ServiceGrid } from "@/components/services/service-grid";
import { getServices } from "@/lib/services/queries";

export async function generateMetadata({ params }: PageProps<"/[lang]/services">): Promise<Metadata> {
  const { lang } = await params;
  return isLocale(lang) ? { title: getDictionary(lang).services.title, description: getDictionary(lang).services.subtitle } : {};
}

export default async function ServicesPage({ params }: PageProps<"/[lang]/services">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const services = await getServices();
  return (
    <>
      <PageHeader title={t.services.title} subtitle={t.services.subtitle} />
      <Section>
        <ServiceGrid services={services} lang={lang} t={t} />
        <div className="mt-8"><ButtonLink href={`/${lang}/request-service`} size="lg">{t.services.requestCta}</ButtonLink></div>
      </Section>
      <Section tone="muted">
        <SectionHeader title={t.services.how} />
        <ol className="grid gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-4">
          {t.services.steps.map((step, i) => (
            <li key={step} className="rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
              <span className="mb-4 flex size-9 items-center justify-center rounded-full bg-navy text-sm font-bold text-white">{i + 1}</span>
              <p className="text-sm font-medium text-navy">{step}</p>
            </li>
          ))}
        </ol>
      </Section>
    </>
  );
}
