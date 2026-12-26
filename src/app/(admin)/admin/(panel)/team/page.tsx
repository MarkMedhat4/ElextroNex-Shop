import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Flash, Table, card } from "@/components/admin/ui";
import { addAdmin, changeAdmin } from "@/app/actions/admin-ops";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/fields";
import { ROLES, toRole } from "@/lib/admin-roles";

export const metadata = { title: "Team" };

export default async function TeamPage({ searchParams }: PageProps<"/admin/team">) {
  const me = await requireAdmin("admins");
  const sp = await searchParams;
  const { data } = await createAdminClient().from("admin_users").select("*").order("created_at");
  return (
    <>
      <AdminTitle title="Admin team and roles" />
      <Flash message={sp.msg} />
      <section className={`${card} mb-6 text-sm`}>
        <p><b>Owner</b>: everything, including settings, team and audit log.</p>
        <p><b>Manager</b>: orders, payments, products, images, inventory, coupons, customers, analytics, services and quotations.</p>
        <p><b>Staff</b>: orders, Buy &amp; Sell and service requests (no payment approval, no quotations).</p>
      </section>
      <Table head={["Name", "Role", "Added", ""]}>
        {(data ?? []).map((a) => (
          <tr key={a.user_id}>
            <td className="px-4 py-3 font-medium">{a.username}{a.user_id === me.id && " (you)"}</td>
            <td className="px-4 py-3">{a.user_id === me.id ? toRole(a.role) : (
              <form action={changeAdmin} className="flex gap-2"><input type="hidden" name="id" value={a.user_id} /><input type="hidden" name="op" value="role" /><Select name="role" defaultValue={toRole(a.role)} aria-label={`Role of ${a.username}`} className="w-36">{ROLES.map((r) => <option key={r}>{r}</option>)}</Select><Button size="sm" variant="ghost">Save</Button></form>
            )}</td>
            <td className="px-4 py-3">{new Date(a.created_at).toLocaleDateString("en-GB")}</td>
            <td className="px-4 py-3">{a.user_id !== me.id && <form action={changeAdmin}><input type="hidden" name="id" value={a.user_id} /><input type="hidden" name="op" value="remove" /><input type="hidden" name="role" value={toRole(a.role)} /><Button size="sm" variant="ghost">Remove</Button></form>}</td>
          </tr>
        ))}
      </Table>
      <section className={`${card} mt-6`}>
        <h2 className="mb-3 font-bold text-navy">Add an admin</h2>
        <form action={addAdmin} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_160px_auto]">
          <Field label="Email of their website account"><Input name="email" type="email" required dir="ltr" /></Field>
          <Field label="Admin name"><Input name="username" required minLength={2} maxLength={60} /></Field>
          <Field label="Role"><Select name="role" defaultValue="staff">{ROLES.map((r) => <option key={r}>{r}</option>)}</Select></Field>
          <Button>Add</Button>
        </form>
      </section>
    </>
  );
}
