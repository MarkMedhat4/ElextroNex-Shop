"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { Heart, Languages, Menu, Search, ShoppingCart, User, X } from "lucide-react";
import { useCart, useFavorites } from "@/lib/shop/stores";
import type { Locale } from "@/lib/i18n/config";
import { formatEgp } from "@/lib/money";

interface NavLink { href: string; label: string; exact?: boolean }

export function NavLinks({ links }: { links: NavLink[] }) {
  const path = usePathname();
  return (
    <ul className="flex items-center gap-1">
      {links.map((l) => {
        const active = l.exact ? path === l.href : path.startsWith(l.href);
        return (
          <li key={l.href}>
            <Link href={l.href} aria-current={active ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? "bg-sky-100 text-navy" : "text-muted-foreground hover:bg-sky-50 hover:text-navy"}`}>
              {l.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-navy">{n > 99 ? "99+" : n}</span>;
}

const iconBtn = "relative flex h-11 w-11 items-center justify-center rounded-lg text-navy transition-colors hover:bg-sky-100";

function QueryAware({ other, href, label, enabled }: { other: Locale; href: string; label: string; enabled: boolean }) {
  const sp = useSearchParams();
  const qs = enabled ? sp.toString() : "";
  return <Anchor other={other} href={`${href}${qs ? `?${qs}` : ""}`} label={label} />;
}

function Anchor({ other, href, label }: { other: Locale; href: string; label: string }) {
  return (
    <Link href={href} hrefLang={other} lang={other} className="flex h-11 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-navy transition-colors hover:bg-sky-100">
      <Languages size={18} aria-hidden /><span>{label}</span>
    </Link>
  );
}

function LanguageSwitch({ lang, label }: { lang: Locale; label: string }) {
  const path = usePathname();
  const other: Locale = lang === "ar" ? "en" : "ar";
  const rest = path.split("/").slice(2).join("/");
  const base = `/${other}${rest ? `/${rest}` : ""}`;
  // useSearchParams() needs a Suspense boundary; the fallback is the same link without the query string.
  return <Suspense fallback={<Anchor other={other} href={base} label={label} />}><QueryAware other={other} href={base} label={label} enabled /></Suspense>;
}

export function HeaderActions({ lang, labels }: { lang: Locale; labels: { cart: string; favorites: string; account: string; switchTo: string } }) {
  const cart = useCart();
  const favs = useFavorites();
  return (
    <>
      <Link href={`/${lang}/favorites`} className={`${iconBtn} max-sm:hidden`} aria-label={`${labels.favorites} (${favs.length})`}><Heart size={22} /><Badge n={favs.length} /></Link>
      <Link href={`/${lang}/cart`} className={iconBtn} aria-label={`${labels.cart} (${cart.length})`}><ShoppingCart size={22} /><Badge n={cart.length} /></Link>
      <Link href={`/${lang}/account`} className={iconBtn} aria-label={labels.account}><User size={22} /></Link>
      <LanguageSwitch lang={lang} label={labels.switchTo} />
    </>
  );
}

interface Suggestion { slug: string; name: string; sku: string; price_cents: number }

export function SearchBox({ lang, placeholder, suggestionsLabel, autoFocus }: { lang: Locale; placeholder: string; suggestionsLabel: string; autoFocus?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLFormElement>(null);
  const listId = useId();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(term)}&lang=${lang}`, { signal: ctrl.signal });
        if (res.ok) setItems((await res.json()).items as Suggestion[]);
      } catch { /* aborted or offline */ }
    }, 200);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [q, lang]);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (!boxRef.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  return (
    <form ref={boxRef} role="search" className="relative w-full max-w-xl" onSubmit={(e) => { e.preventDefault(); setOpen(false); router.push(`/${lang}/products?q=${encodeURIComponent(q.trim())}`); }}>
      <Search size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input type="search" value={q} autoFocus={autoFocus} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        placeholder={placeholder} aria-label={placeholder} aria-controls={listId} autoComplete="off" maxLength={80}
        className="h-11 w-full rounded-lg border border-border bg-sky-50 ps-10 pe-3 text-sm focus:border-navy focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky/40" />
      {open && q.trim().length >= 2 && items.length > 0 && (
        <ul id={listId} aria-label={suggestionsLabel} className="absolute inset-x-0 top-12 z-50 overflow-hidden rounded-xl border border-border bg-white shadow-pop">
          {items.map((it) => (
            <li key={it.slug}>
              <Link href={`/${lang}/products/${it.slug}`} onClick={() => setOpen(false)} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-sky-50">
                <span className="min-w-0"><span className="block truncate font-medium text-navy">{it.name}</span><span className="block text-xs text-muted-foreground" dir="ltr">{it.sku}</span></span>
                <span className="shrink-0 font-semibold text-navy">{formatEgp(it.price_cents, lang)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

export function MobileMenu({ lang, links, labels }: { lang: Locale; links: NavLink[]; labels: { menu: string; close: string; search: string; kit: string; buySell: string; contact: string; group: string; faq: string; suggestions: string; favorites: string } }) {
  const path = usePathname();
  // Open state is tied to the path it was opened on, so navigating closes the drawer without an effect.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const setOpen = (v: boolean) => setOpenAt(v ? path : null);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("keydown", esc);
    return () => { document.body.style.overflow = ""; document.removeEventListener("keydown", esc); };
  }, [open]);
  const extra = [
    { href: `/${lang}/favorites`, label: labels.favorites },
    { href: `/${lang}/kit`, label: labels.kit },
    { href: `/${lang}/buy-sell`, label: labels.buySell },
    { href: `/${lang}/group-orders`, label: labels.group },
    { href: `/${lang}/faq`, label: labels.faq },
    { href: `/${lang}/contact`, label: labels.contact },
  ];
  return (
    <div className="xl:hidden">
      <button type="button" className={iconBtn} aria-label={labels.menu} aria-expanded={open} onClick={() => setOpen(true)}><Menu size={24} /></button>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={labels.menu}>
          <div className="absolute inset-0 bg-navy/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 end-0 flex w-[min(86vw,360px)] flex-col gap-4 overflow-y-auto bg-white p-4 shadow-pop">
            <button type="button" className={`${iconBtn} self-end`} aria-label={labels.close} onClick={() => setOpen(false)}><X size={24} /></button>
            <SearchBox lang={lang} placeholder={labels.search} suggestionsLabel={labels.suggestions} />
            <ul className="flex flex-col">
              {[...links, ...extra].map((l) => (
                <li key={l.href}><Link href={l.href} className="block rounded-lg px-3 py-3 text-base font-medium text-navy hover:bg-sky-50">{l.label}</Link></li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
