import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";

export default async function NewProduct() {
  await requireAdmin("catalog");
  const { data: cats } = await createAdminClient().from("categories").select("id,name_en").order("sort_order");
  return (<><AdminTitle title="Add product" /><ProductForm categories={cats ?? []} initial={{ sku: "", slug: "", category_id: null, name_en: "", name_ar: "", description_en: "", description_ar: "", price: "", unit: "piece", pack_size: null, min_qty: 1, qty_step: 1, stock_quantity: 0, track_inventory: false, status: "draft", is_featured: false, needs_review: false, specs: "" }} /></>);
}
