import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Table } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";

export const metadata = { title: "Products without images" };

export default async function MissingImages({ searchParams }: PageProps<"/admin/images/missing">) {
  await requireAdmin("catalog");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const { data, count } = await createAdminClient().from("products").select("id,sku,name_en,status", { count: "exact" }).is("main_image_path", null).order("name_en").range((page - 1) * 50, page * 50 - 1);
  return (
    <>
      <AdminTitle title={`Products without images (${count ?? 0})`} action={<ButtonLink href="/admin/images" variant="outline" size="sm">Image importer</ButtonLink>} />
      {!data?.length ? <p className="text-sm text-muted-foreground">Every product has a primary image.</p> : (
        <Table head={["SKU", "Product", "Status"]}>
          {data.map((p) => <tr key={p.id}><td className="px-4 py-3 font-mono text-xs">{p.sku}</td><td className="px-4 py-3"><Link className="text-navy underline" href={`/admin/products/${p.id}`}>{p.name_en}</Link></td><td className="px-4 py-3 capitalize">{p.status}</td></tr>)}
        </Table>
      )}
      <div className="mt-4 flex gap-3">
        {page > 1 && <ButtonLink size="sm" variant="outline" href={`/admin/images/missing?page=${page - 1}`}>Previous</ButtonLink>}
        {page * 50 < (count ?? 0) && <ButtonLink size="sm" variant="outline" href={`/admin/images/missing?page=${page + 1}`}>Next</ButtonLink>}
      </div>
    </>
  );
}
