import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n";
import { Container, PageHeader } from "@/components/ui/section";
import { FacebookIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import { BUSINESS, whatsappLink } from "@/lib/business";

export default async function ContactPage({ params }: PageProps<"/[lang]/contact">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const card = "flex items-center gap-4 rounded-[var(--radius-card)] border border-border bg-white p-6 shadow-card transition-shadow hover:shadow-pop";
  return (
    <>
      <PageHeader title={t.contact.title} subtitle={t.contact.hours} />
      <Container className="grid max-w-3xl gap-4 py-10 md:py-14">
        <a href={whatsappLink(lang === "ar" ? "مرحباً ElectroNex" : "Hello ElectroNex")} target="_blank" rel="noopener noreferrer" className={card}>
          <span className="flex size-12 items-center justify-center rounded-xl bg-emerald-50 text-success"><WhatsAppIcon className="size-6" /></span>
          <span><span className="block font-semibold text-navy">{t.contact.whatsapp}</span><span dir="ltr" className="text-muted-foreground">{BUSINESS.whatsappDisplay}</span></span>
        </a>
        <a href={BUSINESS.facebookUrl} target="_blank" rel="noopener noreferrer" className={card}>
          <span className="flex size-12 items-center justify-center rounded-xl bg-sky-100 text-navy"><FacebookIcon className="size-6" /></span>
          <span><span className="block font-semibold text-navy">{t.contact.facebook}</span><span className="text-muted-foreground">ElectroNex</span></span>
        </a>
      </Container>
    </>
  );
}
