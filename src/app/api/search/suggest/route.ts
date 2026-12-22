import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { productName } from "@/lib/shop/types";

const schema = z.object({ q: z.string().trim().min(2).max(60), lang: z.enum(["en", "ar"]).default("en") });

export async function GET(req: NextRequest) {
  const parsed = schema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ items: [] });
  const sb = await createClient();
  const { data: ids } = await sb.rpc("search_products", { p_q: parsed.data.q, p_limit: 6, p_offset: 0 });
  const list = (ids ?? []) as { id: string }[];
  if (!list.length) return NextResponse.json({ items: [] });
  const { data } = await sb.from("products").select("id,slug,sku,name_en,name_ar,price_cents").in("id", list.map((i) => i.id));
  const byId = new Map((data ?? []).map((p) => [p.id, p]));
  const items = list.map((i) => byId.get(i.id)).filter(Boolean).map((p) => ({ slug: p!.slug, sku: p!.sku, price_cents: p!.price_cents, name: productName(p!, parsed.data.lang) }));
  return NextResponse.json({ items }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120" } });
}
