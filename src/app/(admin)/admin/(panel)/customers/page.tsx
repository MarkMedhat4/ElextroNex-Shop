import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Table } from "@/components/admin/ui";

export const metadata = { title: "Customers" };

export default async function AdminCustomers() {
  await requireAdmin();
  const db = createAdminClient();
  const [{ data: profiles }, { data: orders }] = await Promise.all([
    db.from("profiles").select("id,full_name,phone,created_at").order("created_at", { ascending: false }).limit(200),
    db.from("orders").select("user_id,total_cents,payment_status"),
  ]);
  const stats = new Map<string, { n: number; spent: number }>();
  (orders ?? []).forEach((o) => { const s = stats.get(o.user_id) ?? { n: 0, spent: 0 }; s.n++; if (o.payment_status === "paid") s.spent += o.total_cents; stats.set(o.user_id, s); });
  return (
    <>
      <AdminTitle title={`Customers (${profiles?.length ?? 0})`} />
      <Table head={["Name", "Phone", "Orders", "Paid total (EGP)", "Joined"]}>
        {(profiles ?? []).map((p) => <tr key={p.id}><td className="px-4 py-3 font-medium">{p.full_name || "—"}</td><td className="px-4 py-3" dir="ltr">{p.phone ?? "—"}</td><td className="px-4 py-3">{stats.get(p.id)?.n ?? 0}</td><td className="px-4 py-3">{((stats.get(p.id)?.spent ?? 0) / 100).toLocaleString("en-US")}</td><td className="px-4 py-3">{new Date(p.created_at).toLocaleDateString("en-GB")}</td></tr>)}
      </Table>
    </>
  );
}
