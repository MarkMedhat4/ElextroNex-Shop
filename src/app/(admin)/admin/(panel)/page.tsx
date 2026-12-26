import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Flash, Stat, Table } from "@/components/admin/ui";
import { can } from "@/lib/admin-roles";
import { formatEgp } from "@/lib/money";
import Link from "next/link";

export const metadata = { title: "Overview" };

export default async function AdminHome({ searchParams }: PageProps<"/admin">) {
  const admin = await requireAdmin();
  const denied = (await searchParams).denied === "1";
  const money = can(admin.role, "analytics");
  const db = createAdminClient();
  const count = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
  const head = { count: "exact" as const, head: true };
  const [orders, fresh, pending, confirmed, products, out, customers, rev, recent] = await Promise.all([
    count(db.from("orders").select("id", head)),
    count(db.from("orders").select("id", head).eq("status", "pending")),
    count(db.from("orders").select("id", head).eq("payment_status", "pending_verification")),
    count(db.from("orders").select("id", head).eq("payment_status", "paid")),
    count(db.from("products").select("id", head).neq("status", "archived")),
    count(db.from("products").select("id", head).eq("track_inventory", true).eq("stock_quantity", 0).neq("status", "archived")),
    count(db.from("profiles").select("id", head)),
    db.rpc("admin_analytics"),
    db.from("orders").select("id,order_no,first_name,last_name,total_cents,status,payment_status,created_at").order("created_at", { ascending: false }).limit(8),
  ]);
  // The database function is not capped at the API row limit; fall back to a plain sum before migration 0009.
  let revenue = (rev.data as { revenue_cents?: number } | null)?.revenue_cents;
  if (revenue === undefined) revenue = ((await db.from("orders").select("total_cents").eq("payment_status", "paid")).data ?? []).reduce((s, o) => s + o.total_cents, 0);
  return (
    <>
      <AdminTitle title="Overview" />
      <Flash message={denied ? "Your role does not allow that page." : undefined} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total orders" value={orders} /><Stat label="New orders" value={fresh} tone={fresh ? "warn" : undefined} />
        <Stat label="Pending payments" value={pending} tone={pending ? "warn" : undefined} /><Stat label="Confirmed payments" value={confirmed} tone="ok" />
        <Stat label="Total products" value={products} /><Stat label="Out of stock" value={out} tone={out ? "warn" : undefined} />
        <Stat label="Customers" value={customers} />{money && <Stat label="Revenue (paid orders)" value={formatEgp(revenue)} tone="ok" />}
      </div>
      <h2 className="mb-3 mt-10 text-lg font-bold text-navy">Recent orders</h2>
      <Table head={["Order", "Customer", "Status", "Payment", "Total"]}>
        {(recent.data ?? []).map((o) => (<tr key={o.id}><td className="px-4 py-3"><Link className="font-semibold text-navy underline" href={`/admin/orders/${o.id}`}>{o.order_no}</Link></td><td className="px-4 py-3">{o.first_name} {o.last_name}</td><td className="px-4 py-3">{o.status}</td><td className="px-4 py-3">{o.payment_status}</td><td className="px-4 py-3 font-semibold">{formatEgp(o.total_cents)}</td></tr>))}
      </Table>
    </>
  );
}
