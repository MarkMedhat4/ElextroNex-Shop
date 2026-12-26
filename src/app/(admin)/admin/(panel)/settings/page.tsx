import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, card } from "@/components/admin/ui";
import { saveShipping, saveSiteSetting } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/fields";
import { CONTENT_KEYS } from "@/lib/content";
import { BUSINESS } from "@/lib/business";

export const metadata = { title: "Settings" };

export default async function AdminSettings() {
  await requireAdmin("settings");
  const db = createAdminClient();
  const [{ data: ship }, { data: site }] = await Promise.all([db.from("shipping_settings").select("*").eq("id", 1).single(), db.from("site_settings").select("key,value")]);
  const sv = (k: string) => String((site ?? []).find((s) => s.key === k)?.value ?? "");
  return (
    <>
      <AdminTitle title="Settings" />
      <div className="grid max-w-3xl gap-6">
        <section className={card}>
          <h2 className="mb-3 font-bold text-navy">Shipping</h2>
          <form action={saveShipping} className="grid gap-4 sm:grid-cols-2">
            <Field label="Standard delivery fee (EGP)"><Input name="fee" defaultValue={String((ship?.standard_fee_cents ?? 15000) / 100)} inputMode="decimal" dir="ltr" required /></Field>
            <Field label="Free-delivery governorates (comma separated, exact English names)"><Input name="free" defaultValue={(ship?.free_governorates ?? []).join(", ")} dir="ltr" /></Field>
            <Button className="sm:w-fit">Save shipping</Button>
          </form>
        </section>
        <section className={card}>
          <h2 className="mb-3 font-bold text-navy">Payment methods (read-only)</h2>
          <p className="text-sm text-muted-foreground">InstaPay and Orange Cash → {BUSINESS.payment.recipientEn} / {BUSINESS.payment.recipientAr} — <span dir="ltr">{BUSINESS.payment.number}</span>. Change in <code>src/lib/business.ts</code> and redeploy.</p>
        </section>
        <section className={card}>
          <h2 className="mb-3 font-bold text-navy">Website content</h2>
          <p className="mb-4 text-sm text-muted-foreground">Leave a box empty to use the built-in text. For FAQ, privacy and terms, separate entries with a blank line; the first line of each entry is the question or heading.</p>
          {CONTENT_KEYS.map((k) => {
            const ar = k.endsWith("_ar");
            const short = k.includes("announcement");
            const label = `${k.replace("public.", "").replace(/_(en|ar)$/, "")} (${ar ? "Arabic" : "English"})`;
            return (
              <form key={k} action={saveSiteSetting} className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                <input type="hidden" name="key" value={k} />
                <label className="flex-1 text-sm font-medium capitalize">{label}
                  {short ? <Input name="value" defaultValue={sv(k)} maxLength={300} dir={ar ? "rtl" : "ltr"} /> : <Textarea name="value" defaultValue={sv(k)} maxLength={8000} dir={ar ? "rtl" : "ltr"} />}
                </label>
                <Button variant="outline">Save</Button>
              </form>
            );
          })}
        </section>
      </div>
    </>
  );
}
