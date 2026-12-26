import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Table, card } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/fields";
import { NewBatch } from "@/components/admin/import/new-batch";
import { IndexExisting } from "@/components/admin/import/index-existing";

export const metadata = { title: "Image importer" };

export default async function ImagesPage() {
  await requireAdmin("catalog");
  const db = createAdminClient();
  const [batches, counts, unhashed] = await Promise.all([
    db.from("import_batches").select("id,name,status,total_files,created_at,completed_at").order("created_at", { ascending: false }).limit(50),
    db.rpc("import_batch_counts"),
    db.from("product_images").select("id", { count: "exact", head: true }).or("sha256.is.null,phash.is.null"),
  ]);
  if (batches.error) {
    return (<><AdminTitle title="Image importer" /><Alert kind="error">The importer tables are not in the database yet. Run supabase/migrations/0005_image_import.sql in the Supabase SQL editor, then reload this page.</Alert></>);
  }
  const rows = (counts.data ?? []) as { batch_id: string; status: string; duplicate: boolean; approved: boolean; n: number }[];
  const sum = (id: string, f: (c: (typeof rows)[number]) => boolean) => rows.filter((c) => c.batch_id === id && f(c)).reduce((a, c) => a + Number(c.n), 0);
  const when = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { timeZone: "Africa/Cairo", dateStyle: "short", timeStyle: "short" }) : "—");
  return (
    <>
      <AdminTitle title="Image importer" action={<ButtonLink href="/admin/images/missing" variant="outline" size="sm">Products without images</ButtonLink>} />
      <div className={`${card} mb-6 space-y-4`}>
        <h2 className="text-lg font-bold text-navy">New import batch</h2>
        <p className="text-sm text-muted-foreground">Test with 20 images, then 100, before the full folder.</p>
        <NewBatch />
        {(unhashed.count ?? 0) > 0 && <IndexExisting count={unhashed.count!} />}
      </div>
      <h2 className="mb-3 text-lg font-bold text-navy">Import history</h2>
      {!batches.data?.length ? <p className="text-sm text-muted-foreground">No imports yet.</p> : (
        <Table head={["Batch", "Status", "Total", "Processed", "Duplicates", "Failed", "Approved", "Uploaded", "Started", "Completed"]}>
          {batches.data.map((b) => (
            <tr key={b.id}>
              <td className="px-4 py-3"><Link className="font-semibold text-navy underline" href={`/admin/images/${b.id}`}>{b.name}</Link><br /><span className="font-mono text-xs text-muted-foreground">{b.id.slice(0, 8)}</span></td>
              <td className="px-4 py-3 capitalize">{b.status}</td>
              <td className="px-4 py-3">{b.total_files}</td>
              <td className="px-4 py-3">{sum(b.id, (c) => !["pending", "processing", "failed"].includes(c.status))}</td>
              <td className="px-4 py-3">{sum(b.id, (c) => c.duplicate)}</td>
              <td className="px-4 py-3">{sum(b.id, (c) => c.status === "failed")}</td>
              <td className="px-4 py-3">{sum(b.id, (c) => c.approved)}</td>
              <td className="px-4 py-3">{sum(b.id, (c) => c.status === "imported")}</td>
              <td className="px-4 py-3 whitespace-nowrap">{when(b.created_at)}</td>
              <td className="px-4 py-3 whitespace-nowrap">{when(b.completed_at)}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
