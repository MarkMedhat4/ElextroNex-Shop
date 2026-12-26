import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { ButtonLink } from "@/components/ui/button";

export default async function GroupOrdersPage({ params }: PageProps<"/[lang]/group-orders">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  return (
    <>
      <PageHeader title={t.group.title} subtitle={t.group.subtitle} />
      <Container className="max-w-3xl py-10 md:py-14">
        <ul className="flex flex-col gap-3">{t.group.points.map((p) => <li key={p} className="flex items-start gap-3"><Check className="mt-1 size-5 shrink-0 text-success" aria-hidden /><span>{p}</span></li>)}</ul>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href={`/${lang}/request-service?service=electronic-components-supply&topic=group`} size="lg">{t.group.cta}</ButtonLink>
          <ButtonLink href={`/${lang}/kit`} size="lg" variant="outline">{t.group.kit}</ButtonLink>
        </div>
      </Container>
    </>
  );
}
