import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { StatusBadge } from "@/components/ui/status-badge";
import { orderStatusLabel, paymentStatusLabel } from "@/lib/shop/labels";
import { statusText, type StatusLabel } from "@/lib/services/types";
import { formatEgp } from "@/lib/money";

export const formatDate = (value: string, lang: Locale) => new Date(value).toLocaleDateString(lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { timeZone: "Africa/Cairo" });

export interface OrderRow { id: string; order_no: string; status: string; payment_status: string; total_cents: number; created_at: string }
export interface RequestRow { id: string; request_no: string; title: string; status: string; created_at: string; service_name_en: string; service_name_ar: string }

export function OrderList({ orders, lang, t }: { orders: OrderRow[]; lang: Locale; t: Dictionary }) {
  if (!orders.length) return <p className="text-muted-foreground">{t.account.noOrders}</p>;
  return (
    <ul className="divide-y divide-border">
      {orders.map((o) => (
        <li key={o.id}><Link href={`/${lang}/account/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-sky-50">
          <span><span className="font-semibold text-navy" dir="ltr">{o.order_no}</span><span className="block text-xs text-muted-foreground">{formatDate(o.created_at, lang)}</span></span>
          <span className="flex flex-wrap items-center gap-2"><StatusBadge status={o.status} label={orderStatusLabel(t, o.status)} /><StatusBadge status={o.payment_status} label={paymentStatusLabel(t, o.payment_status)} /><span className="font-bold text-navy">{formatEgp(o.total_cents, lang)}</span></span>
        </Link></li>
      ))}
    </ul>
  );
}

export function RequestList({ requests, statuses, lang, t }: { requests: RequestRow[]; statuses: readonly StatusLabel[]; lang: Locale; t: Dictionary }) {
  if (!requests.length) return <p className="text-muted-foreground">{t.sreq.none}</p>;
  return (
    <ul className="divide-y divide-border">
      {requests.map((r) => (
        <li key={r.id}><Link href={`/${lang}/account/requests/${r.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-sky-50">
          <span className="min-w-0"><span className="block truncate font-semibold text-navy" dir="auto">{r.title}</span><span className="block text-xs text-muted-foreground"><bdi>{r.request_no}</bdi> · {lang === "ar" ? r.service_name_ar : r.service_name_en} · {formatDate(r.created_at, lang)}</span></span>
          <StatusBadge status={r.status} label={statusText(statuses, r.status, lang)} />
        </Link></li>
      ))}
    </ul>
  );
}
