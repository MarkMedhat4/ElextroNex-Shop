import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, MigrationNotice, Table } from "@/components/admin/ui";
import { StatusBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { inputCls } from "@/components/ui/fields";
import { getStatuses } from "@/lib/services/queries";
import { statusText } from "@/lib/services/types";
import { formatEgp } from "@/lib/money";

export const metadata = { title: "Service requests" };

export default async function AdminServiceRequests({ searchParams }: PageProps<"/admin/service-requests">) {
  await requireAdmin("requests");
  const sp = await searchParams;
  const statuses = await getStatuses();
  const status = typeof sp.status === "string" && statuses.some((s) => s.code === sp.status) ? sp.status : "";
  let q = createAdminClient().from("service_requests").select("id,request_no,title,status,service_name_en,budget_cents,created_at");
  if (status) q = q.eq("status", status);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <AdminTitle title="Service requests" />
      {error ? <MigrationNotice file="0008_services.sql" /> : (
        <>
          <form className="mb-4 flex flex-wrap gap-2">
            <select name="status" defaultValue={status} className={`${inputCls} w-72`} aria-label="Status"><option value="">All statuses</option>{statuses.map((s) => <option key={s.code} value={s.code}>{s.label_en}</option>)}</select>
            <Button variant="outline">Filter</Button>
          </form>
          <Table head={["Request", "Service", "Title", "Budget", "Status", "Received"]}>
            {(data ?? []).map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3"><Link className="font-semibold text-navy underline" href={`/admin/service-requests/${r.id}`}>{r.request_no}</Link></td>
                <td className="px-4 py-3">{r.service_name_en}</td><td className="px-4 py-3" dir="auto">{r.title}</td>
                <td className="px-4 py-3">{r.budget_cents == null ? "—" : formatEgp(r.budget_cents)}</td>
                <td className="px-4 py-3"><StatusBadge status={r.status} label={statusText(statuses, r.status, "en")} /></td>
                <td className="px-4 py-3">{new Date(r.created_at).toLocaleDateString("en-GB")}</td>
              </tr>
            ))}
          </Table>
          {!data?.length && <p className="mt-4 text-sm text-muted-foreground">No requests yet.</p>}
        </>
      )}
    </>
  );
}
