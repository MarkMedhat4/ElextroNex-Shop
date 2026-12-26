import { notFound } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { ButtonLink } from "@/components/ui/button";
import { getContent, parseBlocks } from "@/lib/content";

export default async function FaqPage({ params }: PageProps<"/[lang]/faq">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const custom = parseBlocks(await getContent(`public.faq_${lang}`));
  const items = custom.length ? custom.map((b) => ({ q: b.h, a: b.p })) : t.faq.items;
  return (
    <>
      <PageHeader title={t.faq.title} />
      <Container className="max-w-3xl py-10 md:py-14">
        <div className="flex flex-col gap-3">
          {items.map((item) => (
            <details key={item.q} className="group rounded-[var(--radius-card)] border border-border bg-white p-5 shadow-card">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-navy">{item.q}<ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" aria-hidden /></summary>
              <p className="mt-3 whitespace-pre-line leading-7 text-muted-foreground">{item.a}</p>
            </details>
          ))}
        </div>
        <ButtonLink href={`/${lang}/contact`} variant="outline" className="mt-8">{t.nav.contact}</ButtonLink>
      </Container>
    </>
  );
}
