import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { FavoritesView } from "@/components/shop/favorites-view";

export default async function FavoritesPage({ params }: PageProps<"/[lang]/favorites">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (<><PageHeader title={t.favorites.title} /><Container className="py-10"><FavoritesView lang={lang} t={t} /></Container></>);
}
