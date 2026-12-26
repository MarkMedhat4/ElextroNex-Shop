import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import type { Service } from "@/lib/services/types";
import { formatEgp } from "@/lib/money";
import { ServiceIcon } from "./service-icon";

export function ServiceGrid({ services, lang, t }: { services: Service[]; lang: Locale; t: Dictionary }) {
  const ar = lang === "ar";
  return (
    <ul className="grid gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3">
      {services.map((s) => (
        <li key={s.slug}>
          <Link href={`/${lang}/services/${s.slug}`} className="flex h-full flex-col gap-4 rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card transition-all hover:-translate-y-0.5 hover:border-sky hover:shadow-pop">
            <span className="flex size-12 items-center justify-center rounded-lg bg-sky-100 text-navy"><ServiceIcon name={s.icon} /></span>
            <h3 className="text-lg font-semibold leading-snug text-navy">{ar ? s.name_ar : s.name_en}</h3>
            <p className="text-sm text-muted-foreground">{ar ? s.summary_ar : s.summary_en}</p>
            <span className="mt-auto flex items-center justify-between gap-3 pt-2 text-sm">
              <span className="font-semibold text-navy">{s.starting_price_cents != null ? `${t.services.startingFrom} ${formatEgp(s.starting_price_cents, lang)}` : t.services.quotedPrice}</span>
              <span className="inline-flex items-center gap-1 font-semibold text-navy">{t.services.view}<ArrowRight size={16} className="rtl:rotate-180" aria-hidden /></span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
