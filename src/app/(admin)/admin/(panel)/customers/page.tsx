import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Table } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { inputCls } from "@/components/ui/fields";

export const metadata = { title: "Customers" };

export default async function AdminCustomers({ searchParams }: PageProps<"/admin/customers">) {
  await requireAdmin("customers");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60).replace(/[%_,()\\]/g, " ").trim() : "";
  const db = createAdminClient();
  const [{ data: profiles }, { data: orders }] = await Promise.all([
    (q ? db.from("profiles").select("id,full_name,phone,created_at").or(`full_name.ilike.%${q}%,phone.ilike.%${q}%`) : db.from("profiles").select("id,full_name,phone,created_at")).order("created_at", { ascending: false }).limit(200),
    db.from("orders").select("user_id,total_cents,payment_status"),
  ]);
  const stats = new Map<string, { n: number; spent: number }>();
  (orders ?? []).forEach((o) => { const s = stats.get(o.user_id) ?? { n: 0, spent: 0 }; s.n++; if (o.payment_status === "paid") s.spent += o.total_cents; stats.set(o.user_id, s); });
  return (
    <>
      <AdminTitle title={`Customers (${profiles?.length ?? 0})`} />
      <form className="mb-4 flex gap-2"><input name="q" defaultValue={q} placeholder="Search name or phone" className={`${inputCls} max-w-xs`} /><Button variant="outline">Search</Button></form>
      <Table head={["Name", "Phone", "Orders", "Paid total (EGP)", "Joined"]}>
        {(profiles ?? []).map((p) => <tr key={p.id}><td className="px-4 py-3 font-medium">{p.full_name || "—"}</td><td className="px-4 py-3" dir="ltr">{p.phone ?? "—"}</td><td className="px-4 py-3">{stats.get(p.id)?.n ?? 0}</td><td className="px-4 py-3">{((stats.get(p.id)?.spent ?? 0) / 100).toLocaleString("en-US")}</td><td className="px-4 py-3">{new Date(p.created_at).toLocaleDateString("en-GB")}</td></tr>)}
      </Table>
    </>
  );
}
