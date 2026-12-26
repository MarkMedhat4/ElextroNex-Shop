import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { HeaderActions, MobileMenu, NavLinks, SearchBox } from "./header-client";
import { Container } from "@/components/ui/section";

export function Header({ lang, t }: { lang: Locale; t: Dictionary }) {
  const links = [
    { href: `/${lang}`, label: t.nav.home, exact: true },
    { href: `/${lang}/products`, label: t.nav.products },
    { href: `/${lang}/categories`, label: t.nav.categories },
    { href: `/${lang}/services`, label: t.nav.services },
    { href: `/${lang}/about`, label: t.nav.about },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur">
      <Container className="flex h-[68px] items-center gap-2 sm:gap-3 lg:gap-6">
        <Link href={`/${lang}`} className="shrink-0" aria-label={`${t.brand.name} — ${t.nav.home}`}>
          {/* Official logo, shown unmodified; multiply blend only hides the logo's off-white canvas on the white bar. */}
          <Image src="/logo.png" alt={t.brand.name} width={302} height={253} priority className="h-[52px] w-auto rounded-md" />
        </Link>
        <nav aria-label="Primary" className="hidden xl:block"><NavLinks links={links} /></nav>
        <div className="hidden min-w-0 flex-1 md:block"><SearchBox lang={lang} placeholder={t.nav.search} suggestionsLabel={t.products.suggestions} /></div>
        <div className="ms-auto flex items-center md:ms-0 md:gap-1">
          <HeaderActions lang={lang} labels={{ cart: t.nav.cart, favorites: t.nav.favorites, account: t.nav.account, switchTo: t.nav.language }} />
          <MobileMenu lang={lang} links={links} labels={{ menu: t.nav.menu, close: t.nav.close, search: t.nav.search, kit: t.nav.kit, buySell: t.nav.buySell, contact: t.nav.contact, group: t.nav.group, faq: t.nav.faq, suggestions: t.products.suggestions, favorites: t.nav.favorites }} />
        </div>
      </Container>
    </header>
  );
}
