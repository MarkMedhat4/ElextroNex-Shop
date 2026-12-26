import { notFound } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { Alert } from "@/components/ui/fields";
import { ButtonLink, btn } from "@/components/ui/button";
import { RequestForm } from "@/components/services/request-form";
import { getServices } from "@/lib/services/queries";
import { getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { whatsappLink } from "@/lib/business";

export default async function RequestServicePage({ params, searchParams }: PageProps<"/[lang]/request-service">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const sp = await searchParams;
  const [services, user] = await Promise.all([getServices(), getUser()]);
  const wanted = typeof sp.service === "string" ? sp.service : "";
  const selected = services.some((s) => s.slug === wanted) ? wanted : (services[0]?.slug ?? "");
  const online = services.some((s) => s.id);
  let phone = "";
  if (user) phone = (await (await createClient()).from("profiles").select("phone").eq("id", user.id).maybeSingle()).data?.phone ?? "";
  const here = `/${lang}/request-service${wanted ? `?service=${encodeURIComponent(selected)}` : ""}`;
  return (
    <>
      <PageHeader title={t.sreq.title} subtitle={t.sreq.subtitle} />
      <Container className="max-w-2xl py-10">
        {!online ? (
          <Alert kind="info">
            <p className="mb-3">{t.sreq.unavailable}</p>
            <a href={whatsappLink(services.find((s) => s.slug === selected)?.name_en ?? "")} target="_blank" rel="noopener noreferrer" className={btn("primary")}><MessageCircle size={18} aria-hidden />{t.common.whatsapp}</a>
          </Alert>
        ) : !user ? (
          <Alert kind="info">
            <p className="mb-3">{t.sreq.loginRequired}</p>
            <ButtonLink href={`/${lang}/account/login?next=${encodeURIComponent(here)}`}>{t.common.signIn}</ButtonLink>
          </Alert>
        ) : (
          <RequestForm lang={lang} t={t} selected={selected} phone={phone} defaultTitle={sp.topic === "group" ? t.group.requestTitle : ""}
            services={services.map((s) => ({ slug: s.slug, name: lang === "ar" ? s.name_ar : s.name_en }))} />
        )}
      </Container>
    </>
  );
}
