"use client";
import { useActionState } from "react";
import { saveProduct } from "@/app/actions/admin";
import type { ActionResult } from "@/lib/validation/schemas";
import { Alert, Field, Input, Select, Textarea } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export interface ProductFormData {
  id?: string; sku: string; slug: string; category_id: string | null; name_en: string; name_ar: string; description_en: string; description_ar: string;
  price: string; unit: string; pack_size: number | null; min_qty: number; qty_step: number; stock_quantity: number; track_inventory: boolean;
  status: string; is_featured: boolean; needs_review: boolean; specs: string;
}

export function ProductForm({ initial, categories }: { initial: ProductFormData; categories: { id: string; name_en: string }[] }) {
  const [state, action, pending] = useActionState<ActionResult<{ id: string }> | null, FormData>(saveProduct, null);
  const fe = (k: string) => (state && !state.ok ? state.fieldErrors?.[k] : undefined);
  const chk = "size-4 accent-navy";
  return (
    <form action={action} className="grid max-w-4xl gap-5 rounded-xl border border-border bg-white p-6 shadow-card sm:grid-cols-2">
      <input type="hidden" name="id" value={initial.id ?? ""} />
      {state && !state.ok && <div className="sm:col-span-2"><Alert kind="error">{state.message}</Alert></div>}
      {state?.ok && <div className="sm:col-span-2"><Alert kind="success">Saved.</Alert></div>}
      <Field label="SKU" error={fe("sku")}><Input name="sku" defaultValue={initial.sku} required dir="ltr" /></Field>
      <Field label="URL slug (lowercase-with-dashes)" error={fe("slug")}><Input name="slug" defaultValue={initial.slug} required dir="ltr" pattern="[a-z0-9]+(-[a-z0-9]+)*" /></Field>
      <Field label="English name" error={fe("name_en")}><Input name="name_en" defaultValue={initial.name_en} required /></Field>
      <Field label="Arabic name" error={fe("name_ar")}><Input name="name_ar" defaultValue={initial.name_ar} dir="rtl" /></Field>
      <Field label="Category"><Select name="category_id" defaultValue={initial.category_id ?? ""}><option value="">— none —</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}</Select></Field>
      <Field label="Price (EGP) — leave empty if not approved" error={fe("price")}><Input name="price" defaultValue={initial.price} inputMode="decimal" dir="ltr" /></Field>
      <Field label="Unit"><Select name="unit" defaultValue={initial.unit}>{["piece", "pack", "wire", "meter", "set"].map((u) => <option key={u}>{u}</option>)}</Select></Field>
      <Field label="Pack size (pieces in a pack, optional)"><Input name="pack_size" type="number" min={1} defaultValue={initial.pack_size ?? ""} dir="ltr" /></Field>
      <Field label="Minimum order quantity"><Input name="min_qty" type="number" min={1} defaultValue={initial.min_qty} dir="ltr" /></Field>
      <Field label="Quantity step"><Input name="qty_step" type="number" min={1} defaultValue={initial.qty_step} dir="ltr" /></Field>
      <Field label="Stock quantity"><Input name="stock_quantity" type="number" min={0} defaultValue={initial.stock_quantity} dir="ltr" /></Field>
      <Field label="Status"><Select name="status" defaultValue={initial.status}><option value="draft">draft (hidden)</option><option value="active">active (published)</option><option value="archived">archived</option></Select></Field>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="track_inventory" defaultChecked={initial.track_inventory} className={chk} />Enforce stock (untick if real stock not yet entered; product stays orderable)</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_featured" defaultChecked={initial.is_featured} className={chk} />Featured on homepage</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="needs_review" defaultChecked={initial.needs_review} className={chk} />Needs manual review</label>
      </div>
      <div className="sm:col-span-2"><Field label="English description"><Textarea name="description_en" defaultValue={initial.description_en} /></Field></div>
      <div className="sm:col-span-2"><Field label="Arabic description"><Textarea name="description_ar" defaultValue={initial.description_ar} dir="rtl" /></Field></div>
      <div className="sm:col-span-2"><Field label="Specifications (one per line, “Name: value”)"><Textarea name="specs" defaultValue={initial.specs} dir="auto" /></Field></div>
      <div className="sm:col-span-2"><Field label="Add / replace main image (JPG, PNG, WebP, ≤ 5 MB)" error={undefined}><input name="image" type="file" accept="image/png,image/jpeg,image/webp" className="text-sm file:me-3 file:h-11 file:border-0 file:bg-sky-100 file:px-4 file:font-semibold file:text-navy" /></Field></div>
      <Button size="lg" disabled={pending} className="sm:col-span-2 sm:w-fit">{pending ? "Saving…" : "Save product"}</Button>
    </form>
  );
}
