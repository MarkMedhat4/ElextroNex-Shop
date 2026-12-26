import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-500.css";
import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/cairo/arabic-400.css";
import "@fontsource/cairo/arabic-600.css";
import "@fontsource/cairo/arabic-700.css";
import "@fontsource/cairo/latin-400.css";
import "@fontsource/cairo/latin-600.css";
import "@fontsource/cairo/latin-700.css";
import "../../globals.css";
import { dirOf, isLocale, locales } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { getContent } from "@/lib/content";

export function generateStaticParams() { return locales.map((lang) => ({ lang })); }

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "https://electronex.com";
  return {
    metadataBase: new URL(site),
    title: { default: `ElectroNex — ${t.brand.slogan}`, template: "%s | ElectroNex" },
    description: t.home.heroText,
    alternates: { languages: { en: "/en", ar: "/ar" } },
    icons: { icon: "/logo.png" },
  };
}

export default async function StoreLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const announcement = await getContent(`public.announcement_${lang}`);
  return (
    <html lang={lang} dir={dirOf(lang)}>
      <body className="flex min-h-screen flex-col">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-navy focus:px-4 focus:py-2 focus:text-white">
          {lang === "ar" ? "تخطي إلى المحتوى" : "Skip to content"}
        </a>
        {announcement && <p className="bg-navy px-4 py-2 text-center text-sm font-medium text-white">{announcement}</p>}
        <Header lang={lang} t={t} />
        <main id="main" className="flex-1">{children}</main>
        <Footer lang={lang} t={t} />
      </body>
    </html>
  );
}
