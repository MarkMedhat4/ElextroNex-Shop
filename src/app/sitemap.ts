import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://electronex.com";
  const pages = ["", "/products", "/categories", "/about", "/contact", "/kit", "/buy-sell", "/services", "/request-service", "/group-orders", "/faq", "/privacy", "/terms",
    "/services/electronic-components-supply", "/services/assembly-installation", "/services/breadboard-troubleshooting-repair", "/services/graduation-projects-support", "/services/industrial-business-projects"];
  const entries: MetadataRoute.Sitemap = ["en", "ar"].flatMap((l) => pages.map((p) => ({ url: `${site}/${l}${p}` })));
  try {
    const sb = await createClient();
    const { data } = await sb.from("products").select("slug").limit(5000);
    (data ?? []).forEach((p) => ["en", "ar"].forEach((l) => entries.push({ url: `${site}/${l}/products/${p.slug}` })));
  } catch { /* catalog unavailable: static pages only */ }
  return entries;
}
