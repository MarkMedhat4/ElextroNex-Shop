import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container } from "@/components/ui/section";
import { LoginForm } from "@/components/shop/auth-forms";
import { getUser } from "@/lib/auth";

export default async function LoginPage({ params, searchParams }: PageProps<"/[lang]/account/login">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (await getUser()) redirect(`/${lang}/account`);
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const t = getDictionary(lang);
  return (<Container className="max-w-md py-14"><h1 className="mb-6 text-3xl font-bold text-navy">{t.account.login}</h1><LoginForm lang={lang} t={t} next={next} /></Container>);
}
