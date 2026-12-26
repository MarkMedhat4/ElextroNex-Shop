import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Table } from "@/components/admin/ui";
import { btn, Button } from "@/components/ui/button";
import { formatEgp } from "@/lib/money";
import { quickStock, setProductStatus } from "@/app/actions/admin";
import { inputCls } from "@/components/ui/fields";

export const metadata = { title: "Products" };
const PAGE = 50;

export default async function AdminProducts({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin("catalog");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 60) : "";
  const status = typeof sp.status === "string" && ["draft", "active", "archived"].includes(sp.status) ? sp.status : "";
  const page = Math.max(parseInt(typeof sp.page === "string" ? sp.page : "1", 10) || 1, 1);
  const db = createAdminClient();
  let query = db.from("products").select("id,sku,name_en,price_cents,stock_quantity,track_inventory,status,needs_review,categories(name_en)", { count: "exact" });
  if (status) query = query.eq("status", status);
  if (q) { const safe = q.replace(/[%_,()\\]/g, " "); query = query.or(`name_en.ilike.%${safe}%,name_ar.ilike.%${safe}%,sku.ilike.%${safe}%`); }
  const { data, count } = await query.order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE - 1);
  const pages = Math.max(Math.ceil((count ?? 0) / PAGE), 1);
  const link = (p: number) => `/admin/products?${new URLSearchParams({ ...(q && { q }), ...(status && { status }), page: String(p) })}`;
  return (
    <>
      <AdminTitle title={`Products (${count ?? 0})`} action={<Link href="/admin/products/new" className={btn("primary", "md")}>Add product</Link>} />
      <form className="mb-4 flex flex-wrap gap-2"><input name="q" defaultValue={q} placeholder="Search name or SKU" className={`${inputCls} max-w-xs`} />
        <select name="status" defaultValue={status} className={`${inputCls} w-40`}><option value="">All statuses</option><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></select><Button variant="outline">Filter</Button></form>
      <Table head={["SKU", "Name", "Category", "Price", "Stock", "Status", ""]}>
        {(data ?? []).map((p) => {
          const cat = Array.isArray(p.categories) ? p.categories[0] : p.categories;
          return (
            <tr key={p.id}>
              <td className="px-4 py-3 font-mono text-xs" dir="ltr">{p.sku}</td>
              <td className="px-4 py-3 font-medium">{p.name_en}{p.needs_review && <span className="ms-2 rounded bg-amber-50 px-1.5 py-0.5 text-xs text-warning">review</span>}</td>
              <td className="px-4 py-3">{cat?.name_en ?? "—"}</td>
              <td className="px-4 py-3">{p.price_cents === null ? <span className="text-warning">No price</span> : formatEgp(p.price_cents)}</td>
              <td className="px-4 py-3"><form action={quickStock} className="flex items-center gap-1"><input type="hidden" name="id" value={p.id} /><input name="stock" type="number" min={0} defaultValue={p.track_inventory ? p.stock_quantity : ""} placeholder="n/a" className="h-9 w-20 rounded-md border border-border px-2 text-sm" aria-label="Stock" /><Button size="sm" variant="ghost">Set</Button></form></td>
              <td className="px-4 py-3"><form action={setProductStatus} className="flex items-center gap-1"><input type="hidden" name="id" value={p.id} /><select name="status" defaultValue={p.status} className="h-9 rounded-md border border-border px-1 text-sm" aria-label="Status"><option value="active">active</option><option value="draft">draft</option><option value="archived">archived</option></select><Button size="sm" variant="ghost">Go</Button></form></td>
              <td className="px-4 py-3"><Link className="font-semibold text-navy underline" href={`/admin/products/${p.id}`}>Edit</Link></td>
            </tr>
          );
        })}
      </Table>
      <div className="mt-4 flex items-center justify-center gap-3 text-sm">{page > 1 && <Link className={btn("outline", "sm")} href={link(page - 1)}>Previous</Link>}<span>Page {page} / {pages}</span>{page < pages && <Link className={btn("outline", "sm")} href={link(page + 1)}>Next</Link>}</div>
    </>
  );
}
