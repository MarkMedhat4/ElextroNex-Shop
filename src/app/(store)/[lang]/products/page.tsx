import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { ProductGrid } from "@/components/shop/product-card";
import { getCategories, searchProducts } from "@/lib/shop/queries";
import { btn } from "@/components/ui/button";
import { inputCls } from "@/components/ui/fields";

const qsSchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.string().regex(/^[a-z0-9-]+$/).max(60).optional(),
  sort: z.enum(["newest", "price_asc", "price_desc", "name_asc"]).default("newest"),
  inStock: z.string().optional(),
  min: z.coerce.number().int().min(0).max(1_000_000).optional(),
  max: z.coerce.number().int().min(0).max(1_000_000).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export default async function ProductsPage({ params, searchParams }: PageProps<"/[lang]/products">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const raw = await searchParams;
  const flat = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const parsed = qsSchema.safeParse(flat);
  const f = parsed.success ? parsed.data : qsSchema.parse({});
  const [cats, res] = await Promise.all([
    getCategories(),
    searchProducts({ q: f.q, category: f.category, sort: f.sort, inStock: f.inStock === "1", min: f.min !== undefined ? f.min * 100 : undefined, max: f.max !== undefined ? f.max * 100 : undefined, page: f.page }),
  ]);
  const pages = Math.max(Math.ceil(res.total / res.pageSize), 1);
  const href = (over: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    const cur: Record<string, string | number | undefined> = { q: f.q, category: f.category, sort: f.sort === "newest" ? undefined : f.sort, inStock: f.inStock, min: f.min, max: f.max, page: f.page, ...over };
    Object.entries(cur).forEach(([k, v]) => v !== undefined && v !== "" && sp.set(k, String(v)));
    const s = sp.toString();
    return `/${lang}/products${s ? `?${s}` : ""}`;
  };
  const activeCat = cats.find((c) => c.slug === f.category);

  return (
    <>
      <PageHeader title={activeCat ? (lang === "ar" ? activeCat.name_ar : activeCat.name_en) : t.products.title} subtitle={f.q ? `“${f.q}” — ${res.total} ${t.products.results}` : `${res.total} ${t.products.results}`} />
      <Container className="grid gap-8 py-10 lg:grid-cols-[260px_1fr]">
        <aside aria-label={t.products.filters}>
          <form method="get" className="flex flex-col gap-5 rounded-[var(--radius-card)] border border-border bg-white p-5 shadow-card">
            <input type="hidden" name="category" value={f.category ?? ""} />
            <label className="flex flex-col gap-1.5 text-sm font-medium">{t.nav.search.split("…")[0]}
              <input name="q" defaultValue={f.q} maxLength={80} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">{t.common.sort}
              <select name="sort" defaultValue={f.sort} className={inputCls}>
                <option value="newest">{t.sort.newest}</option><option value="price_asc">{t.sort.priceAsc}</option>
                <option value="price_desc">{t.sort.priceDesc}</option><option value="name_asc">{t.sort.nameAsc}</option>
              </select>
            </label>
            <fieldset className="flex flex-col gap-1.5"><legend className="mb-1.5 text-sm font-medium">{t.products.priceRange}</legend>
              <div className="flex gap-2">
                <input name="min" type="number" min={0} inputMode="numeric" placeholder={t.products.min} defaultValue={f.min} className={inputCls} aria-label={t.products.min} />
                <input name="max" type="number" min={0} inputMode="numeric" placeholder={t.products.max} defaultValue={f.max} className={inputCls} aria-label={t.products.max} />
              </div>
            </fieldset>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="inStock" value="1" defaultChecked={f.inStock === "1"} className="size-4 accent-navy" />{t.products.inStockOnly}</label>
            <div className="flex gap-2"><button className={btn("primary", "md", "flex-1")}>{t.products.apply}</button><Link href={`/${lang}/products`} className={btn("outline", "md")}>{t.products.clear}</Link></div>
          </form>
          <nav aria-label={t.common.category} className="mt-6 rounded-[var(--radius-card)] border border-border bg-white p-3 shadow-card">
            <ul className="flex flex-col">
              <li><Link href={href({ category: undefined, page: 1 })} aria-current={!f.category ? "page" : undefined} className={`block rounded-lg px-3 py-2 text-sm ${!f.category ? "bg-sky-100 font-semibold text-navy" : "hover:bg-sky-50"}`}>{t.common.all}</Link></li>
              {cats.flatMap((c) => (c.parent_id ? [] : [c, ...cats.filter((s) => s.parent_id === c.id)])).map((c) => (
                <li key={c.id} className={c.parent_id ? "ms-4" : undefined}><Link href={href({ category: c.slug, page: 1 })} aria-current={f.category === c.slug ? "page" : undefined} className={`flex justify-between gap-2 rounded-lg px-3 py-2 text-sm ${f.category === c.slug ? "bg-sky-100 font-semibold text-navy" : "hover:bg-sky-50"}`}><span>{lang === "ar" ? c.name_ar : c.name_en}</span><span className="text-muted-foreground">{c.count}</span></Link></li>
              ))}
            </ul>
          </nav>
        </aside>
        <div>
          {res.products.length ? <ProductGrid products={res.products} lang={lang} t={t} /> : <p className="rounded-[var(--radius-card)] border border-dashed border-border p-10 text-center text-muted-foreground">{t.common.noResults}</p>}
          {pages > 1 && (
            <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-3">
              {res.page > 1 && <Link href={href({ page: res.page - 1 })} className={btn("outline", "sm")}>{t.common.previous}</Link>}
              <span className="text-sm text-muted-foreground">{t.common.page} {res.page} {t.common.of} {pages}</span>
              {res.page < pages && <Link href={href({ page: res.page + 1 })} className={btn("outline", "sm")}>{t.common.next}</Link>}
            </nav>
          )}
        </div>
      </Container>
    </>
  );
}
