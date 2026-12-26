import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, MigrationNotice, card } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { SERVICE_ICONS } from "@/components/services/service-icon";
import { saveService, saveStatusLabel } from "@/app/actions/admin-services";
import { can } from "@/lib/admin-roles";
import { getStatuses } from "@/lib/services/queries";
import type { Service } from "@/lib/services/types";

export const metadata = { title: "Services" };

function ServiceForm({ s }: { s?: Service }) {
  return (
    <form action={saveService} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={s?.id ?? ""} />
      <Field label="Name (English)"><Input name="name_en" defaultValue={s?.name_en} required /></Field>
      <Field label="Name (Arabic)"><Input name="name_ar" defaultValue={s?.name_ar} required dir="rtl" /></Field>
      <Field label="URL name"><Input name="slug" defaultValue={s?.slug} required dir="ltr" pattern="[a-z0-9]+(-[a-z0-9]+)*" /></Field>
      <Field label="Starting price in EGP (empty = on quotation)"><Input name="price" defaultValue={s?.starting_price_cents != null ? String(s.starting_price_cents / 100) : ""} inputMode="decimal" dir="ltr" /></Field>
      <Field label="Summary (English)"><Textarea name="summary_en" defaultValue={s?.summary_en} maxLength={300} /></Field>
      <Field label="Summary (Arabic)"><Textarea name="summary_ar" defaultValue={s?.summary_ar} maxLength={300} dir="rtl" /></Field>
      <Field label="Description (English)"><Textarea name="description_en" defaultValue={s?.description_en} maxLength={3000} /></Field>
      <Field label="Description (Arabic)"><Textarea name="description_ar" defaultValue={s?.description_ar} maxLength={3000} dir="rtl" /></Field>
      <Field label="Included items, one per line (English)"><Textarea name="features_en" defaultValue={s?.features_en.join("\n")} /></Field>
      <Field label="Included items, one per line (Arabic)"><Textarea name="features_ar" defaultValue={s?.features_ar.join("\n")} dir="rtl" /></Field>
      <Field label="Icon"><Select name="icon" defaultValue={s?.icon ?? "wrench"}>{SERVICE_ICONS.map((i) => <option key={i}>{i}</option>)}</Select></Field>
      <Field label="Order"><Input name="sort_order" type="number" min={0} defaultValue={s?.sort_order ?? 0} /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="is_active" defaultChecked={s?.is_active ?? true} className="size-4 accent-navy" />Visible on the website</label>
      <Button className="sm:justify-self-end">{s ? "Save service" : "Add service"}</Button>
    </form>
  );
}

export default async function AdminServices() {
  const admin = await requireAdmin("catalog");
  const [{ data, error }, statuses] = await Promise.all([createAdminClient().from("services").select("*").order("sort_order"), getStatuses()]);
  return (
    <>
      <AdminTitle title="Engineering services" />
      {error ? <MigrationNotice file="0008_services.sql" /> : (
        <div className="flex max-w-4xl flex-col gap-4">
          {((data ?? []) as Service[]).map((s) => (
            <details key={s.slug} className={card}><summary className="cursor-pointer font-bold text-navy">{s.name_en}{s.is_active === false && " (hidden)"}</summary><div className="mt-4"><ServiceForm s={s} /></div></details>
          ))}
          <details className={card}><summary className="cursor-pointer font-bold text-navy">Add a new service</summary><div className="mt-4"><ServiceForm /></div></details>
          {can(admin.role, "settings") && (
            <details className={card}><summary className="cursor-pointer font-bold text-navy">Request status names</summary>
              <div className="mt-4 flex flex-col gap-3">
                {statuses.map((st) => (
                  <form key={st.code} action={saveStatusLabel} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                    <input type="hidden" name="code" value={st.code} />
                    <Input name="label_en" defaultValue={st.label_en} aria-label={`${st.code} English`} required />
                    <Input name="label_ar" defaultValue={st.label_ar} aria-label={`${st.code} Arabic`} required dir="rtl" />
                    <Button variant="outline">Save</Button>
                  </form>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
    </>
  );
}
