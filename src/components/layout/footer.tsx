import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { Container } from "@/components/ui/section";
import { FacebookIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import { BUSINESS } from "@/lib/business";

export function Footer({ lang, t }: { lang: Locale; t: Dictionary }) {
  const quick = [
    { href: `/${lang}`, label: t.nav.home },
    { href: `/${lang}/products`, label: t.nav.products },
    { href: `/${lang}/categories`, label: t.nav.categories },
    { href: `/${lang}/services`, label: t.nav.services },
    { href: `/${lang}/kit`, label: t.nav.kit },
    { href: `/${lang}/group-orders`, label: t.nav.group },
    { href: `/${lang}/buy-sell`, label: t.nav.buySell },
    { href: `/${lang}/about`, label: t.nav.about },
    { href: `/${lang}/contact`, label: t.nav.contact },
    { href: `/${lang}/faq`, label: t.nav.faq },
    { href: `/${lang}/privacy`, label: t.nav.privacy },
    { href: `/${lang}/terms`, label: t.nav.terms },
  ];
  const other = lang === "ar" ? "en" : "ar";
  return (
    <footer className="bg-navy text-white">
      <Container className="grid gap-10 py-14 md:grid-cols-3">
        <div>
          <div className="inline-block rounded-xl bg-logo p-2"><Image src="/logo.png" alt={t.brand.name} width={302} height={253} className="h-16 w-auto" /></div>
          <p className="mt-4 text-lg font-bold">{t.brand.name}</p>
          <p className="mt-1 text-sm text-white/80">{t.brand.slogan}</p>
          <p className="mt-3 text-sm text-accent" dir="ltr">{t.brand.powered}</p>
        </div>
        <nav aria-label={t.footer.quickLinks}>
          <h2 className="mb-4 text-sm font-semibold uppercase text-white/70">{t.footer.quickLinks}</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {quick.map((l) => <li key={l.href}><Link href={l.href} className="text-white/90 hover:text-accent">{l.label}</Link></li>)}
          </ul>
        </nav>
        <div>
          <h2 className="mb-4 text-sm font-semibold uppercase text-white/70">{t.footer.contactInfo}</h2>
          <ul className="flex flex-col gap-3 text-sm">
            <li><a href={BUSINESS.whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-accent"><WhatsAppIcon className="size-5" /><span dir="ltr">{BUSINESS.whatsappDisplay}</span></a></li>
            <li><a href={BUSINESS.facebookUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-accent"><FacebookIcon className="size-5" /><span>ElectroNex</span></a></li>
            <li className="flex items-center gap-2 text-white/80">{t.footer.language}:
              <Link href={`/${other}`} hrefLang={other} lang={other} className="rounded-md border border-white/30 px-2 py-0.5 hover:border-accent hover:text-accent">{t.nav.language}</Link>
            </li>
          </ul>
        </div>
      </Container>
      <div className="border-t border-white/15 py-4 text-center text-xs text-white/70">© {new Date().getFullYear()} {t.brand.name}. {t.footer.rights}</div>
    </footer>
  );
}
