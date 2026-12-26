import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Flash, MigrationNotice, Table, card } from "@/components/admin/ui";
import { adjustStock, setThreshold } from "@/app/actions/admin-ops";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/fields";

export const metadata = { title: "Inventory" };

export default async function AdminInventory({ searchParams }: PageProps<"/admin/inventory">) {
  await requireAdmin("inventory");
  const sp = await searchParams;
  const db = createAdminClient();
  const [low, history] = await Promise.all([
    db.rpc("low_stock_products", { p_limit: 200 }),
    db.from("stock_movements").select("id,delta,stock_after,reason,note,created_at,order_id,products(sku,name_en)").order("id", { ascending: false }).limit(100),
  ]);
  const rows = (low.data ?? []) as { id: string; sku: string; name_en: string; stock_quantity: number; low_stock_threshold: number }[];
  return (
    <>
      <AdminTitle title="Inventory" />
      <Flash message={sp.msg} />
      {history.error || low.error ? <MigrationNotice file="0006_v2_core.sql (and 0009_analytics.sql)" /> : (
        <>
          <section className={`${card} mb-6`}>
            <h2 className="mb-3 font-bold text-navy">Adjust stock</h2>
            <form action={adjustStock} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_120px_180px_1fr_auto]">
              <Field label="SKU"><Input name="sku" required dir="ltr" /></Field>
              <Field label="Change (+/−)"><Input name="delta" type="number" required dir="ltr" /></Field>
              <Field label="Reason"><Select name="reason"><option value="restock">Restock</option><option value="correction">Count correction</option><option value="damage">Damaged</option><option value="return">Return</option><option value="adjustment">Other</option></Select></Field>
              <Field label="Note"><Input name="note" maxLength={300} dir="auto" /></Field>
              <Button>Apply</Button>
            </form>
          </section>
          <h2 className="mb-3 text-lg font-bold text-navy">Low and out of stock ({rows.length})</h2>
          {!rows.length ? <p className="mb-6 text-sm text-muted-foreground">No tracked product is at or below its alert level. Stock is tracked once a quantity is entered for a product.</p> : (
            <div className="mb-8"><Table head={["SKU", "Product", "In stock", "Alert at"]}>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs" dir="ltr">{p.sku}</td>
                  <td className="px-4 py-3"><Link className="font-medium text-navy underline" href={`/admin/products/${p.id}`}>{p.name_en}</Link></td>
                  <td className={`px-4 py-3 font-bold ${p.stock_quantity === 0 ? "text-danger" : "text-warning"}`}>{p.stock_quantity}</td>
                  <td className="px-4 py-3"><form action={setThreshold} className="flex items-center gap-1"><input type="hidden" name="id" value={p.id} /><input name="threshold" type="number" min={0} defaultValue={p.low_stock_threshold} aria-label={`Alert level for ${p.sku}`} className="h-9 w-20 rounded-md border border-border px-2 text-sm" /><Button size="sm" variant="ghost">Set</Button></form></td>
                </tr>
              ))}
            </Table></div>
          )}
          <h2 className="mb-3 text-lg font-bold text-navy">Stock history (last 100)</h2>
          <Table head={["Time", "Product", "Change", "After", "Reason", "Note"]}>
            {(history.data ?? []).map((m) => {
              const p = (Array.isArray(m.products) ? m.products[0] : m.products) as { sku: string; name_en: string } | null;
              return (
                <tr key={m.id}>
                  <td className="whitespace-nowrap px-4 py-3">{new Date(m.created_at).toLocaleString("en-GB", { timeZone: "Africa/Cairo" })}</td>
                  <td className="px-4 py-3">{p?.name_en} <span className="text-xs text-muted-foreground" dir="ltr">{p?.sku}</span></td>
                  <td className={`px-4 py-3 font-semibold ${m.delta < 0 ? "text-danger" : "text-success"}`} dir="ltr">{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                  <td className="px-4 py-3">{m.stock_after}</td>
                  <td className="px-4 py-3">{m.order_id ? <Link className="underline" href={`/admin/orders/${m.order_id}`}>{m.reason}</Link> : m.reason}</td>
                  <td className="px-4 py-3 text-xs" dir="auto">{m.note}</td>
                </tr>
              );
            })}
          </Table>
        </>
      )}
    </>
  );
}
