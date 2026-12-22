import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://electronex.com";
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/en/account", "/ar/account", "/en/checkout", "/ar/checkout"] }], sitemap: `${site}/sitemap.xml` };
}
