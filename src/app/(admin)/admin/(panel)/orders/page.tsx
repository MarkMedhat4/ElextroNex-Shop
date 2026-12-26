import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Table } from "@/components/admin/ui";
import { btn, Button } from "@/components/ui/button";
import { inputCls } from "@/components/ui/fields";
import { formatEgp } from "@/lib/money";

export const metadata = { title: "Orders" };
const STATUS = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const PAY = ["unpaid", "pending_verification", "paid", "rejected", "refunded"];

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin("orders");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60).replace(/[%_,()\\]/g, " ") : "";
  const status = typeof sp.status === "string" && STATUS.includes(sp.status) ? sp.status : "";
  const pay = typeof sp.pay === "string" && PAY.includes(sp.pay) ? sp.pay : "";
  const page = Math.max(parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1, 1);
  let query = createAdminClient().from("orders").select("id,order_no,first_name,last_name,phone,status,payment_status,payment_method,total_cents,created_at", { count: "exact" });
  if (status) query = query.eq("status", status);
  if (pay) query = query.eq("payment_status", pay);
  if (q) query = query.or(`order_no.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%,phone.ilike.%${q}%,email.ilike.%${q}%`);
  const { data, count } = await query.order("created_at", { ascending: false }).range((page - 1) * 50, page * 50 - 1);
  const params = new URLSearchParams({ ...(q && { q }), ...(status && { status }), ...(pay && { pay }) });
  return (
    <>
      <AdminTitle title={`Orders (${count ?? 0})`} action={<a className={btn("outline", "md")} href={`/api/admin/export?${params}`}>Export CSV</a>} />
      <form className="mb-4 flex flex-wrap gap-2"><input name="q" defaultValue={q} placeholder="Order no, name, phone, email" className={`${inputCls} max-w-xs`} />
        <select name="status" defaultValue={status} className={`${inputCls} w-40`}><option value="">All statuses</option>{STATUS.map((s) => <option key={s}>{s}</option>)}</select>
        <select name="pay" defaultValue={pay} className={`${inputCls} w-52`}><option value="">All payments</option>{PAY.map((s) => <option key={s}>{s}</option>)}</select><Button variant="outline">Filter</Button></form>
      <Table head={["Order", "Customer", "Phone", "Status", "Payment", "Total", "Date"]}>
        {(data ?? []).map((o) => (
          <tr key={o.id}><td className="px-4 py-3"><Link className="font-semibold text-navy underline" href={`/admin/orders/${o.id}`}>{o.order_no}</Link></td><td className="px-4 py-3">{o.first_name} {o.last_name}</td><td className="px-4 py-3" dir="ltr">{o.phone}</td><td className="px-4 py-3">{o.status}</td><td className="px-4 py-3">{o.payment_status} <span className="text-xs text-muted-foreground">({o.payment_method})</span></td><td className="px-4 py-3 font-semibold">{formatEgp(o.total_cents)}</td><td className="px-4 py-3">{new Date(o.created_at).toLocaleDateString("en-GB")}</td></tr>
        ))}
      </Table>
    </>
  );
}
