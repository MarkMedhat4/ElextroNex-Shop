import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { getCategories } from "@/lib/shop/queries";

export default async function CategoriesPage({ params }: PageProps<"/[lang]/categories">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const cats = await getCategories();
  return (
    <>
      <PageHeader title={t.categoriesPage.title} subtitle={t.categoriesPage.subtitle} />
      <Container className="py-10 md:py-14">
        <ul className="grid gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3">
          {cats.filter((c) => !c.parent_id).map((c) => (
            <li key={c.id} className="flex flex-col gap-2">
              <Link href={`/${lang}/products?category=${c.slug}`} className="flex flex-1 items-center justify-between gap-4 rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card transition-all hover:-translate-y-0.5 hover:border-sky hover:shadow-pop">
                <span className="text-lg font-semibold text-navy">{lang === "ar" ? c.name_ar : c.name_en}</span>
                <span className="rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-navy">{c.count} {t.categoriesPage.items}</span>
              </Link>
              {cats.some((s) => s.parent_id === c.id) && (
                <ul className="flex flex-wrap gap-2">
                  {cats.filter((s) => s.parent_id === c.id).map((s) => <li key={s.id}><Link href={`/${lang}/products?category=${s.slug}`} className="inline-block rounded-full border border-border bg-white px-3 py-1.5 text-sm font-medium text-navy hover:border-sky">{lang === "ar" ? s.name_ar : s.name_en}</Link></li>)}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
