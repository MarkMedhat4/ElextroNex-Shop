import { adminApi, must } from "@/lib/import/server";

export function GET(req: Request) {
  return adminApi(req, null, async ({ db }) => {
    const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 80).replace(/[,()%*\\"]/g, " ").trim();
    let query = db.from("products").select("id,sku,name_en").order("name_en").limit(20);
    if (q) query = query.or(`name_en.ilike.%${q}%,sku.ilike.%${q}%,name_ar.ilike.%${q}%`);
    return { products: must(await query) };
  });
}
