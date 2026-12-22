import type { Dictionary } from "@/lib/i18n";
export const orderStatusLabel = (t: Dictionary, s: string) => (t.orders.statuses as Record<string, string>)[s] ?? s;
export const paymentStatusLabel = (t: Dictionary, s: string) => (t.payment.statuses as Record<string, string>)[s] ?? s;
export const STATUS_TONE: Record<string, string> = {
  pending: "bg-amber-50 text-warning", confirmed: "bg-sky-100 text-navy", processing: "bg-sky-100 text-navy", shipped: "bg-indigo-50 text-indigo-800", delivered: "bg-emerald-50 text-success", cancelled: "bg-red-50 text-danger",
  unpaid: "bg-muted text-muted-foreground", pending_verification: "bg-amber-50 text-warning", paid: "bg-emerald-50 text-success", rejected: "bg-red-50 text-danger", refunded: "bg-muted text-navy",
};
