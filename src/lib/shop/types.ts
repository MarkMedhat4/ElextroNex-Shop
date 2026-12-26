export type Unit = "piece" | "pack" | "wire" | "meter" | "set";

export interface Category { id: string; slug: string; name_en: string; name_ar: string; sort_order: number; parent_id?: string | null; }

export interface Product {
  id: string; sku: string; slug: string; category_id: string | null;
  name_en: string; name_ar: string; description_en: string | null; description_ar: string | null;
  price_cents: number; unit: Unit; pack_size: number | null; min_qty: number; qty_step: number;
  stock_quantity: number; track_inventory: boolean; specs: Record<string, string>;
  main_image_path: string | null; is_featured: boolean; sold_count: number; created_at: string;
  categories?: { slug: string; name_en: string; name_ar: string } | null;
}

export const isAvailable = (p: Pick<Product, "track_inventory" | "stock_quantity">) => !p.track_inventory || p.stock_quantity > 0;
export const productName = (p: Pick<Product, "name_en" | "name_ar">, lang: "en" | "ar") => (lang === "ar" && p.name_ar ? p.name_ar : p.name_en);

/** Public URL of a product image stored in Supabase Storage. */
export function productImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return null;
  return `${base}/storage/v1/object/public/product-images/${path.split("/").map(encodeURIComponent).join("/")}`;
}

export const PRODUCT_COLUMNS =
  "id,sku,slug,category_id,name_en,name_ar,description_en,description_ar,price_cents,unit,pack_size,min_qty,qty_step,stock_quantity,track_inventory,specs,main_image_path,is_featured,sold_count,created_at,categories(slug,name_en,name_ar)";

export const EGYPT_GOVERNORATES: { en: string; ar: string }[] = [
  ["Cairo","القاهرة"],["Giza","الجيزة"],["Alexandria","الإسكندرية"],["Qalyubia","القليوبية"],["Sharqia","الشرقية"],["Dakahlia","الدقهلية"],["Gharbia","الغربية"],["Monufia","المنوفية"],["Beheira","البحيرة"],["Kafr El Sheikh","كفر الشيخ"],["Damietta","دمياط"],["Port Said","بورسعيد"],["Ismailia","الإسماعيلية"],["Suez","السويس"],["North Sinai","شمال سيناء"],["South Sinai","جنوب سيناء"],["Fayoum","الفيوم"],["Beni Suef","بني سويف"],["Minya","المنيا"],["Assiut","أسيوط"],["Sohag","سوهاج"],["Qena","قنا"],["Luxor","الأقصر"],["Aswan","أسوان"],["Red Sea","البحر الأحمر"],["New Valley","الوادي الجديد"],["Matrouh","مطروح"],
].map(([en, ar]) => ({ en, ar }));
