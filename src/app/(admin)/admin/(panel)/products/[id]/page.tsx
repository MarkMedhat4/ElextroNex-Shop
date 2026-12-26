import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, Table } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { ProductImages } from "@/components/admin/product-images";
import { formatEgp } from "@/lib/money";

export default async function EditProduct({ params }: PageProps<"/admin/products/[id]">) {
  await requireAdmin("catalog");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = createAdminClient();
  const [{ data: p }, { data: cats }, { data: hist }, { data: imgs }] = await Promise.all([
    db.from("products").select("*").eq("id", id).maybeSingle(),
    db.from("categories").select("id,name_en").order("sort_order"),
    db.from("product_price_history").select("old_cents,new_cents,changed_at").eq("product_id", id).order("changed_at", { ascending: false }).limit(10),
    db.from("product_images").select("id,storage_path,sort_order").eq("product_id", id).order("sort_order"),
  ]);
  if (!p) notFound();
  return (
    <>
      <AdminTitle title={`Edit: ${p.name_en}`} />
      <ProductForm categories={cats ?? []} initial={{ id: p.id, sku: p.sku, slug: p.slug, category_id: p.category_id, name_en: p.name_en, name_ar: p.name_ar, description_en: p.description_en ?? "", description_ar: p.description_ar ?? "", price: p.price_cents === null ? "" : String(p.price_cents / 100), unit: p.unit, pack_size: p.pack_size, min_qty: p.min_qty, qty_step: p.qty_step, stock_quantity: p.stock_quantity, track_inventory: p.track_inventory, status: p.status, is_featured: p.is_featured, needs_review: p.needs_review, specs: Object.entries((p.specs ?? {}) as Record<string, string>).map(([k, v]) => `${k}: ${v}`).join("\n") }} />
      <h2 className="mb-3 mt-10 text-lg font-bold text-navy">Images</h2>
      <ProductImages productId={p.id} main={p.main_image_path} images={imgs ?? []} />
      <h2 className="mb-3 mt-10 text-lg font-bold text-navy">Price history</h2>
      <Table head={["Date", "Old", "New"]}>{(hist ?? []).map((h) => <tr key={h.changed_at}><td className="px-4 py-3">{new Date(h.changed_at).toLocaleString("en-GB")}</td><td className="px-4 py-3">{h.old_cents === null ? "—" : formatEgp(h.old_cents)}</td><td className="px-4 py-3">{h.new_cents === null ? "—" : formatEgp(h.new_cents)}</td></tr>)}</Table>
    </>
  );
}
