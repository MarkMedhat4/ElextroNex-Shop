import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";

export type AccountTab = "overview" | "profile" | "orders" | "requests" | "addresses";

export function AccountNav({ lang, t, active }: { lang: Locale; t: Dictionary; active: AccountTab }) {
  const tabs: [AccountTab, string, string][] = [
    ["overview", "", t.account2.overview], ["orders", "/orders", t.account.orders], ["requests", "/requests", t.sreq.mine],
    ["addresses", "/addresses", t.account.addresses], ["profile", "/profile", t.account.profile],
  ];
  return (
    <nav aria-label={t.account.title} className="border-b border-border bg-white">
      <ul className="container-x flex gap-1 overflow-x-auto py-2">
        {tabs.map(([key, path, label]) => (
          <li key={key} className="shrink-0">
            <Link href={`/${lang}/account${path}`} aria-current={active === key ? "page" : undefined}
              className={`block rounded-lg px-3 py-2.5 text-sm font-medium ${active === key ? "bg-sky-100 text-navy" : "text-muted-foreground hover:bg-sky-50 hover:text-navy"}`}>{label}</Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
