import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { LegalPage } from "@/components/ui/legal";
import { getContent, parseBlocks } from "@/lib/content";

export default async function TermsPage({ params }: PageProps<"/[lang]/terms">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const custom = parseBlocks(await getContent(`public.terms_${lang}`));
  return <LegalPage title={t.legal.termsTitle} sections={custom.length ? custom : t.legal.terms} />;
}
