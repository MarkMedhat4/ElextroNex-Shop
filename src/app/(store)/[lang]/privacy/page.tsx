import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { LegalPage } from "@/components/ui/legal";
import { getContent, parseBlocks } from "@/lib/content";

export default async function PrivacyPage({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const custom = parseBlocks(await getContent(`public.privacy_${lang}`));
  return <LegalPage title={t.legal.privacyTitle} sections={custom.length ? custom : t.legal.privacy} />;
}
