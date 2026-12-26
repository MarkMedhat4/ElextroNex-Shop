import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, MigrationNotice, Stat, Table, card } from "@/components/admin/ui";
import { formatEgp } from "@/lib/money";

export const metadata = { title: "Analytics" };

interface Analytics {
  orders_total: number; orders_cancelled: number; revenue_cents: number; discount_cents: number; customers: number; customers_30d: number; repeat_customers: number;
  by_status: Record<string, number>; services_by_status: Record<string, number>;
  by_month: { month: string; orders: number; revenue_cents: number }[];
  best_sellers: { sku: string; name: string; qty: number; cents: number }[];
  inventory: { products: number; tracked: number; out_of_stock: number; low_stock: number; units: number; retail_value_cents: number };
}

export default async function AnalyticsPage() {
  await requireAdmin("analytics");
  const { data, error } = await createAdminClient().rpc("admin_analytics");
  if (error || !data) return (<><AdminTitle title="Analytics" /><MigrationNotice file="0006-0009 (0009_analytics.sql last)" /></>);
  const a = data as Analytics;
  const top = Math.max(...a.by_month.map((m) => m.revenue_cents), 1);
  const counts = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => <li key={k} className="flex justify-between"><span>{k.replace(/_/g, " ")}</span><b>{v}</b></li>);
  return (
    <>
      <AdminTitle title="Analytics" action={<a className="font-semibold text-navy underline" href="/api/admin/export" download>Export orders (CSV)</a>} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Revenue (paid, not cancelled)" value={formatEgp(a.revenue_cents)} tone="ok" /><Stat label="Total orders" value={a.orders_total} />
        <Stat label="Cancelled orders" value={a.orders_cancelled} /><Stat label="Discounts given" value={formatEgp(a.discount_cents)} />
        <Stat label="Customers" value={a.customers} /><Stat label="New in 30 days" value={a.customers_30d} />
        <Stat label="Repeat customers" value={a.repeat_customers} /><Stat label="Stock value (selling price)" value={formatEgp(a.inventory.retail_value_cents)} />
        <Stat label="Tracked products" value={`${a.inventory.tracked} / ${a.inventory.products}`} /><Stat label="Units in stock" value={a.inventory.units} />
        <Stat label="Low stock" value={a.inventory.low_stock} tone={a.inventory.low_stock ? "warn" : undefined} /><Stat label="Out of stock" value={a.inventory.out_of_stock} tone={a.inventory.out_of_stock ? "warn" : undefined} />
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2 className="mb-3 font-bold text-navy">Revenue by month</h2>
          {!a.by_month.length && <p className="text-sm text-muted-foreground">No orders yet.</p>}
          <ul className="flex flex-col gap-2 text-sm">{a.by_month.map((m) => (
            <li key={m.month}><div className="flex justify-between gap-3"><span dir="ltr">{m.month} · {m.orders} orders</span><b>{formatEgp(m.revenue_cents)}</b></div><div className="mt-1 h-2 rounded bg-sky-100"><div className="h-2 rounded bg-navy" style={{ width: `${Math.round((m.revenue_cents / top) * 100)}%` }} /></div></li>
          ))}</ul>
        </section>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1">
          <section className={card}><h2 className="mb-3 font-bold text-navy">Orders by status</h2><ul className="space-y-1 text-sm">{counts(a.by_status)}</ul></section>
          <section className={card}><h2 className="mb-3 font-bold text-navy">Service requests by status</h2><ul className="space-y-1 text-sm">{counts(a.services_by_status)}</ul></section>
        </div>
      </div>
      <h2 className="mb-3 mt-8 text-lg font-bold text-navy">Best sellers</h2>
      <Table head={["SKU", "Product", "Units", "Sales"]}>
        {a.best_sellers.map((b) => <tr key={b.sku}><td className="px-4 py-3 font-mono text-xs" dir="ltr">{b.sku}</td><td className="px-4 py-3">{b.name}</td><td className="px-4 py-3 font-semibold">{b.qty}</td><td className="px-4 py-3">{formatEgp(b.cents)}</td></tr>)}
      </Table>
    </>
  );
}
