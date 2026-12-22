import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getShippingSettings } from "@/lib/shop/queries";

export default async function CheckoutPage({ params }: PageProps<"/[lang]/checkout">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const user = await getUser();
  let defaults = { first_name: "", last_name: "", phone: "", email: user?.email ?? "", street: "", city: "", governorate: "" };
  if (user) {
    const sb = await createClient();
    const [{ data: p }, { data: a }] = await Promise.all([
      sb.from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle(),
      sb.from("customer_addresses").select("*").order("is_default", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const [fn, ...rest] = (p?.full_name ?? "").split(" ");
    defaults = { first_name: a?.first_name ?? fn ?? "", last_name: a?.last_name ?? rest.join(" "), phone: a?.phone ?? p?.phone ?? "", email: user.email ?? "", street: a?.street ?? "", city: a?.city ?? "", governorate: a?.governorate ?? "" };
  }
  const shipping = await getShippingSettings();
  return (<><PageHeader title={t.checkout.title} /><Container className="py-10"><CheckoutForm lang={lang} t={t} loggedIn={Boolean(user)} defaults={defaults} shipping={shipping} /></Container></>);
}
