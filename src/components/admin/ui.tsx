import type { ReactNode } from "react";
export const card = "rounded-xl border border-border bg-white p-5 shadow-card";
export function AdminTitle({ title, action }: { title: string; action?: ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold text-navy">{title}</h1>{action}</div>;
}
export function Stat({ label, value, tone }: { label: string; value: string | number; tone?: "warn" | "ok" }) {
  return <div className={card}><p className="text-sm text-muted-foreground">{label}</p><p className={`mt-1 text-2xl font-bold ${tone === "warn" ? "text-warning" : tone === "ok" ? "text-success" : "text-navy"}`}>{value}</p></div>;
}
export function Table({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-white shadow-card">
      <table className="w-full min-w-[640px] text-sm"><thead className="bg-sky-50 text-start text-xs uppercase text-muted-foreground"><tr>{head.map((h) => <th key={h} scope="col" className="px-4 py-3 text-start font-semibold">{h}</th>)}</tr></thead><tbody className="divide-y divide-border">{children}</tbody></table>
    </div>
  );
}
