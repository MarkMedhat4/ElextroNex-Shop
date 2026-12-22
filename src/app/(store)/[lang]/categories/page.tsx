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
          {cats.map((c) => (
            <li key={c.id}>
              <Link href={`/${lang}/products?category=${c.slug}`} className="flex h-full items-center justify-between gap-4 rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card transition-all hover:-translate-y-0.5 hover:border-sky hover:shadow-pop">
                <span className="text-lg font-semibold text-navy">{lang === "ar" ? c.name_ar : c.name_en}</span>
                <span className="rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-navy">{c.count} {t.categoriesPage.items}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
