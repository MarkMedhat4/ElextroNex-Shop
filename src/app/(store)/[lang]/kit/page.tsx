import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { KitBuilder } from "@/components/shop/kit-builder";

export default async function KitPage({ params }: PageProps<"/[lang]/kit">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (<><PageHeader title={t.kit.title} subtitle={t.kit.subtitle} /><Container className="py-10"><KitBuilder lang={lang} t={t} /></Container></>);
}
