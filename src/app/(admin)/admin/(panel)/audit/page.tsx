import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Table } from "@/components/admin/ui";

export const metadata = { title: "Audit logs" };

export default async function AuditPage() {
  await requireAdmin("audit");
  const { data } = await createAdminClient().from("audit_logs").select("id,action,entity,entity_id,meta,ip,created_at").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <AdminTitle title="Audit logs" />
      <Table head={["Time", "Action", "Entity", "Details", "IP"]}>
        {(data ?? []).map((l) => <tr key={l.id}><td className="px-4 py-3 whitespace-nowrap">{new Date(l.created_at).toLocaleString("en-GB")}</td><td className="px-4 py-3 font-medium">{l.action}</td><td className="px-4 py-3">{l.entity} <span className="text-xs text-muted-foreground" dir="ltr">{l.entity_id?.slice(0, 8)}</span></td><td className="px-4 py-3 text-xs text-muted-foreground" dir="ltr">{JSON.stringify(l.meta)}</td><td className="px-4 py-3 text-xs" dir="ltr">{l.ip}</td></tr>)}
      </Table>
    </>
  );
}
