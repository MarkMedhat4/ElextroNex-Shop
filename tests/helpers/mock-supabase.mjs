// UI-TESTING AID ONLY: a tiny fake of the Supabase REST API serving the approved catalog.
// It does NOT validate database logic (that is covered by supabase/tests against real Postgres).
import http from "node:http";
import fs from "node:fs";
import crypto from "node:crypto";

const cat = JSON.parse(fs.readFileSync(new URL("../../data/approved-catalog.json", import.meta.url), "utf8"));
const uuid = (s) => { const h = crypto.createHash("md5").update(s).digest("hex"); return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`; };
const categories = cat.categories.map((c) => ({ id: uuid("cat" + c.slug), ...c }));
const catBySlug = Object.fromEntries(categories.map((c) => [c.slug, c]));
const products = cat.products.filter((p) => p.price_cents !== null).map((p, i) => ({
  id: uuid(p.sku), sku: p.sku, slug: p.slug, category_id: catBySlug[p.category].id, name_en: p.name_en, name_ar: p.name_ar,
  description_en: null, description_ar: null, price_cents: p.price_cents, unit: p.unit, pack_size: p.pack_size, min_qty: 1, qty_step: 1,
  stock_quantity: 0, track_inventory: false, specs: {}, main_image_path: null, is_featured: i % 9 === 0, sold_count: i % 5 === 0 ? 3 : 0,
  created_at: new Date(Date.UTC(2026, 10, 1) + i * 60000).toISOString(),
  categories: { slug: p.category, name_en: catBySlug[p.category].name_en, name_ar: catBySlug[p.category].name_ar },
}));

const send = (res, body, accept = "") => {
  const single = accept.includes("vnd.pgrst.object");
  res.setHeader("content-type", "application/json");
  if (single) { if (!body.length) { res.statusCode = 406; return res.end(JSON.stringify({ message: "no rows" })); } return res.end(JSON.stringify(body[0])); }
  res.setHeader("content-range", `0-${Math.max(body.length - 1, 0)}/${body.length}`);
  res.end(JSON.stringify(body));
};

http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const accept = req.headers.accept ?? "";
  let raw = ""; req.on("data", (c) => (raw += c)); req.on("end", () => {
    const path = u.pathname;
    if (path.endsWith("/rest/v1/categories")) return send(res, categories, accept);
    if (path.endsWith("/rest/v1/shipping_settings")) return send(res, [{ standard_fee_cents: 15000, free_governorates: ["Aswan", "أسوان"], carrier_label: "Aramex checkpoint delivery" }], accept);
    if (path.endsWith("/rest/v1/products")) {
      let list = products;
      const id = u.searchParams.get("id"); const slug = u.searchParams.get("slug"); const cid = u.searchParams.get("category_id"); const feat = u.searchParams.get("is_featured");
      if (id?.startsWith("in.")) { const ids = id.slice(4, -1).split(","); list = list.filter((p) => ids.includes(p.id)); }
      if (id?.startsWith("neq.")) list = list.filter((p) => p.id !== id.slice(4));
      if (slug?.startsWith("eq.")) list = list.filter((p) => p.slug === slug.slice(3));
      if (cid?.startsWith("eq.")) list = list.filter((p) => p.category_id === cid.slice(3));
      if (feat === "eq.true") list = list.filter((p) => p.is_featured);
      const order = u.searchParams.get("order");
      if (order?.startsWith("sold_count")) list = [...list].sort((a, b) => b.sold_count - a.sold_count);
      else if (order?.startsWith("created_at")) list = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
      const lim = Number(u.searchParams.get("limit") ?? 1000);
      if (u.searchParams.get("select") === "category_id") list = list.map((p) => ({ category_id: p.category_id }));
      return send(res, list.slice(0, lim), accept);
    }
    if (path.endsWith("/rest/v1/product_images")) return send(res, [], accept);
    if (path.endsWith("/rpc/search_products")) {
      const a = raw ? JSON.parse(raw) : {};
      const q = (a.p_q ?? "").trim().toLowerCase();
      let list = products.filter((p) => (!a.p_category || p.categories.slug === a.p_category) && (a.p_min == null || p.price_cents >= a.p_min) && (a.p_max == null || p.price_cents <= a.p_max) &&
        (!q || [p.name_en, p.name_ar, p.sku, p.categories.name_en, p.categories.name_ar].some((v) => v.toLowerCase().includes(q))));
      if (a.p_sort === "price_asc") list = [...list].sort((x, y) => x.price_cents - y.price_cents);
      if (a.p_sort === "price_desc") list = [...list].sort((x, y) => y.price_cents - x.price_cents);
      if (a.p_sort === "name_asc") list = [...list].sort((x, y) => x.name_en.localeCompare(y.name_en));
      const total = list.length;
      return send(res, list.slice(a.p_offset ?? 0, (a.p_offset ?? 0) + (a.p_limit ?? 24)).map((p) => ({ id: p.id, total_count: total })), accept);
    }
    res.statusCode = 404; res.end("{}");
  });
}).listen(Number(process.env.MOCK_PORT ?? 54399), () => console.log("mock supabase on", process.env.MOCK_PORT ?? 54399));
