import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { BuySellForms } from "@/components/shop/request-forms";

export default async function BuySellPage({ params }: PageProps<"/[lang]/buy-sell">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (<><PageHeader title={t.buySell.title} subtitle={t.buySell.subtitle} /><Container className="py-10"><BuySellForms lang={lang} t={t} /></Container></>);
}
