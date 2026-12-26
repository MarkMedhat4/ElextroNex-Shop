import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { AccountNav } from "@/components/account/nav";
import { ProfileForm } from "@/components/shop/auth-forms";
import { signedInUser } from "@/lib/shop/account";
import { createClient } from "@/lib/supabase/server";

export default async function ProfilePage({ params }: PageProps<"/[lang]/account/profile">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const user = await signedInUser(lang, "/account/profile");
  const t = getDictionary(lang);
  const { data } = await (await createClient()).from("profiles").select("full_name,phone").eq("id", user.id).maybeSingle();
  return (
    <>
      <PageHeader title={t.account.profile} subtitle={user.email ?? undefined} />
      <AccountNav lang={lang} t={t} active="profile" />
      <Container className="max-w-xl py-10"><section className="rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card"><ProfileForm lang={lang} t={t} defaults={{ full_name: data?.full_name ?? "", phone: data?.phone ?? "" }} /></section></Container>
    </>
  );
}
