import { STATUS_TONE } from "@/lib/shop/labels";
export function StatusBadge({ status, label }: { status: string; label: string }) {
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_TONE[status] ?? "bg-muted"}`}>{label}</span>;
}
