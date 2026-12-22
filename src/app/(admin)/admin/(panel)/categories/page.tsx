import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, card } from "@/components/admin/ui";
import { saveCategory } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";

export const metadata = { title: "Categories" };

function Row({ c }: { c?: { id: string; slug: string; name_en: string; name_ar: string; sort_order: number; is_active: boolean } }) {
  return (
    <form action={saveCategory} className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_90px_auto_auto]">
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <label className="text-xs font-medium">Slug<Input name="slug" defaultValue={c?.slug} required dir="ltr" pattern="[a-z0-9]+(-[a-z0-9]+)*" /></label>
      <label className="text-xs font-medium">English<Input name="name_en" defaultValue={c?.name_en} required /></label>
      <label className="text-xs font-medium">Arabic<Input name="name_ar" defaultValue={c?.name_ar} required dir="rtl" /></label>
      <label className="text-xs font-medium">Order<Input name="sort_order" type="number" defaultValue={c?.sort_order ?? 0} dir="ltr" /></label>
      <label className="flex h-11 items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={c?.is_active ?? true} className="size-4 accent-navy" />Active</label>
      <Button size="md" variant={c ? "outline" : "primary"}>{c ? "Save" : "Add"}</Button>
    </form>
  );
}

export default async function AdminCategories() {
  await requireAdmin();
  const { data } = await createAdminClient().from("categories").select("*").order("sort_order");
  return (
    <>
      <AdminTitle title="Categories" />
      <div className="flex flex-col gap-4">
        <div className={card}><h2 className="mb-3 font-bold text-navy">New category</h2><Row /></div>
        {(data ?? []).map((c) => <div key={c.id} className={card}><Row c={c} /></div>)}
      </div>
    </>
  );
}
