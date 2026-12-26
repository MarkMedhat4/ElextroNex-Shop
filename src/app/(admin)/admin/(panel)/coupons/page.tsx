import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Flash, MigrationNotice, Table, card } from "@/components/admin/ui";
import { createCoupon, toggleCoupon } from "@/app/actions/admin-ops";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/fields";
import { formatEgp } from "@/lib/money";

export const metadata = { title: "Coupons" };

export default async function AdminCoupons({ searchParams }: PageProps<"/admin/coupons">) {
  await requireAdmin("coupons");
  const sp = await searchParams;
  const { data, error } = await createAdminClient().from("coupons").select("*").order("created_at", { ascending: false }).limit(200);
  const day = (v: string | null) => (v ? new Date(v).toLocaleDateString("en-GB", { timeZone: "Africa/Cairo" }) : "—");
  return (
    <>
      <AdminTitle title="Coupons and offers" />
      <Flash message={sp.msg} />
      {error ? <MigrationNotice file="0007_coupons.sql" /> : (
        <>
          <section className={`${card} mb-6`}>
            <h2 className="mb-3 font-bold text-navy">New discount code</h2>
            <form action={createCoupon} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Code"><Input name="code" required minLength={3} maxLength={30} dir="ltr" /></Field>
              <Field label="Type"><Select name="kind"><option value="percent">Percent off</option><option value="fixed">Fixed EGP off</option></Select></Field>
              <Field label="Value (percent or EGP)"><Input name="value" required inputMode="decimal" dir="ltr" /></Field>
              <Field label="Minimum subtotal (EGP)"><Input name="min_subtotal" inputMode="decimal" dir="ltr" /></Field>
              <Field label="Minimum quantity (bulk orders)"><Input name="min_items" type="number" min={0} dir="ltr" /></Field>
              <Field label="Total uses (empty = unlimited)"><Input name="max_uses" type="number" min={1} dir="ltr" /></Field>
              <Field label="Uses per customer"><Input name="per_user_limit" type="number" min={1} defaultValue={1} dir="ltr" /></Field>
              <span />
              <Field label="Starts"><Input name="starts_at" type="date" /></Field>
              <Field label="Ends"><Input name="ends_at" type="date" /></Field>
              <Button className="self-end">Create</Button>
            </form>
            <p className="mt-3 text-xs text-muted-foreground">To announce an offer on the website, add it to the announcement bar in Settings.</p>
          </section>
          <Table head={["Code", "Discount", "Conditions", "Used", "Period", "Status"]}>
            {(data ?? []).map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3 font-mono font-semibold" dir="ltr">{c.code}</td>
                <td className="px-4 py-3">{c.kind === "percent" ? `${c.value}%` : formatEgp(c.value)}</td>
                <td className="px-4 py-3 text-xs">{c.min_subtotal_cents > 0 && <>from {formatEgp(c.min_subtotal_cents)} </>}{c.min_items > 0 && <>· {c.min_items}+ items </>}· {c.per_user_limit}/customer</td>
                <td className="px-4 py-3">{c.used_count}{c.max_uses ? ` / ${c.max_uses}` : ""}</td>
                <td className="px-4 py-3 text-xs">{day(c.starts_at)} → {day(c.ends_at)}</td>
                <td className="px-4 py-3"><form action={toggleCoupon} className="flex items-center gap-2"><input type="hidden" name="id" value={c.id} /><input type="hidden" name="active" value={c.is_active ? "false" : "true"} /><span>{c.is_active ? "Active" : "Off"}</span><Button size="sm" variant="ghost">{c.is_active ? "Disable" : "Enable"}</Button></form></td>
              </tr>
            ))}
          </Table>
        </>
      )}
    </>
  );
}
