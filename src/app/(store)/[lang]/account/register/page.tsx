import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container } from "@/components/ui/section";
import { RegisterForm } from "@/components/shop/auth-forms";

export default async function RegisterPage({ params }: PageProps<"/[lang]/account/register">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (<Container className="max-w-md py-14"><h1 className="mb-6 text-3xl font-bold text-navy">{t.account.register}</h1><RegisterForm lang={lang} t={t} /></Container>);
}
