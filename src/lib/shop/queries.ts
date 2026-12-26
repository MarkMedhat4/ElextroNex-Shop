import "server-only";
import { createClient } from "@/lib/supabase/server";
import { PRODUCT_COLUMNS, type Category, type Product } from "./types";

type Row = Product & { categories: Product["categories"] | Product["categories"][] };
const norm = (r: Row): Product => ({ ...r, categories: Array.isArray(r.categories) ? (r.categories[0] ?? null) : r.categories });

export async function getCategories(): Promise<(Category & { count: number })[]> {
  const sb = await createClient();
  const [{ data: cats }, { data: prods }] = await Promise.all([
    // "*" also works before migration 0006 adds parent_id.
    sb.from("categories").select("*").order("sort_order"),
    sb.from("products").select("category_id"),
  ]);
  const counts = new Map<string, number>();
  (prods ?? []).forEach((p) => p.category_id && counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1));
  const list = (cats ?? []) as Category[];
  // A parent category counts its sub-categories' products too.
  return list.map((c) => ({ ...c, count: (counts.get(c.id) ?? 0) + list.filter((s) => s.parent_id === c.id).reduce((n, s) => n + (counts.get(s.id) ?? 0), 0) }));
}

export interface SearchParams { q?: string; category?: string; sort?: string; inStock?: boolean; min?: number; max?: number; page?: number; pageSize?: number }

export async function searchProducts(p: SearchParams) {
  const sb = await createClient();
  const pageSize = Math.min(p.pageSize ?? 24, 60);
  const page = Math.max(p.page ?? 1, 1);
  const { data: ids, error } = await sb.rpc("search_products", {
    p_q: p.q?.slice(0, 80) || null, p_category: p.category || null, p_sort: p.sort || "newest", p_in_stock: p.inStock ?? false,
    p_min: p.min ?? null, p_max: p.max ?? null, p_limit: pageSize, p_offset: (page - 1) * pageSize,
  });
  if (error) throw new Error(error.message);
  const list = (ids ?? []) as { id: string; total_count: number }[];
  if (!list.length) return { products: [] as Product[], total: 0, page, pageSize };
  const { data } = await sb.from("products").select(PRODUCT_COLUMNS).in("id", list.map((i) => i.id));
  const byId = new Map(((data ?? []) as unknown as Row[]).map((r) => [r.id, norm(r)]));
  return { products: list.map((i) => byId.get(i.id)).filter(Boolean) as Product[], total: Number(list[0].total_count), page, pageSize };
}

export async function listProducts(opts: { featured?: boolean; sort?: "created_at" | "sold_count"; limit?: number }) {
  const sb = await createClient();
  let q = sb.from("products").select(PRODUCT_COLUMNS);
  if (opts.featured) q = q.eq("is_featured", true);
  const { data } = await q.order(opts.sort ?? "created_at", { ascending: false }).limit(opts.limit ?? 8);
  return ((data ?? []) as unknown as Row[]).map(norm);
}

export async function getProductBySlug(slug: string) {
  const sb = await createClient();
  const { data } = await sb.from("products").select(PRODUCT_COLUMNS).eq("slug", slug).maybeSingle();
  if (!data) return null;
  const product = norm(data as unknown as Row);
  const { data: images } = await sb.from("product_images").select("storage_path,sort_order").eq("product_id", product.id).order("sort_order");
  return { product, images: (images ?? []).map((i) => i.storage_path) };
}

export async function getRelated(product: Product, limit = 4) {
  if (!product.category_id) return [];
  const sb = await createClient();
  const { data } = await sb.from("products").select(PRODUCT_COLUMNS).eq("category_id", product.category_id).neq("id", product.id).limit(limit);
  return ((data ?? []) as unknown as Row[]).map(norm);
}

const DEFAULT_SHIPPING = { standard_fee_cents: 15000, free_governorates: ["Aswan", "أسوان"], carrier_label: "Aramex checkpoint delivery" };

export async function getShippingSettings() {
  // Outside the try: cookies() must be able to mark the page as dynamic.
  const sb = await createClient();
  try {
    const { data } = await sb.from("shipping_settings").select("standard_fee_cents,free_governorates,carrier_label").eq("id", 1).single();
    return data ?? DEFAULT_SHIPPING;
  } catch {
    return DEFAULT_SHIPPING; // checkout stays usable; the DB function recomputes shipping authoritatively on order creation
  }
}

export async function getProductsByCategory(slug: string, limit = 4) {
  const sb = await createClient();
  const { data: cat } = await sb.from("categories").select("id").eq("slug", slug).maybeSingle();
  if (!cat) return [];
  const { data } = await sb.from("products").select(PRODUCT_COLUMNS).eq("category_id", cat.id).order("created_at", { ascending: false }).limit(limit);
  return ((data ?? []) as unknown as Row[]).map(norm);
}
