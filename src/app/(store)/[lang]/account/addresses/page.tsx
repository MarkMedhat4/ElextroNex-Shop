import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { AccountNav } from "@/components/account/nav";
import { AddressForm } from "@/components/shop/auth-forms";
import { signedInUser } from "@/lib/shop/account";
import { createClient } from "@/lib/supabase/server";
import { deleteAddressAction } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";

export default async function AddressesPage({ params }: PageProps<"/[lang]/account/addresses">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  await signedInUser(lang, "/account/addresses");
  const t = getDictionary(lang);
  const { data } = await (await createClient()).from("customer_addresses").select("*").order("created_at");
  return (
    <>
      <PageHeader title={t.account.addresses} />
      <AccountNav lang={lang} t={t} active="addresses" />
      <Container className="max-w-2xl py-10">
        <section className="rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card">
          <ul className="mb-6 flex flex-col gap-3">
            {(data ?? []).map((a) => (
              <li key={a.id} className="flex items-start justify-between gap-3 rounded-lg border border-border p-3 text-sm">
                <div><p className="font-semibold">{a.label} {a.is_default && <span className="text-xs text-sky">({t.account.defaultAddress})</span>}</p><p className="text-muted-foreground">{a.first_name} {a.last_name}, {a.street}, {a.city}, {a.governorate}</p></div>
                <form action={deleteAddressAction}><input type="hidden" name="lang" value={lang} /><input type="hidden" name="id" value={a.id} /><Button size="sm" variant="ghost">{t.common.remove}</Button></form>
              </li>
            ))}
          </ul>
          <AddressForm lang={lang} t={t} />
        </section>
      </Container>
    </>
  );
}
