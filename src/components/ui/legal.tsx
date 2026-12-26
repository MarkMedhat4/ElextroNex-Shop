import { Container, PageHeader } from "@/components/ui/section";

export function LegalPage({ title, sections }: { title: string; sections: { h: string; p: string }[] }) {
  return (
    <>
      <PageHeader title={title} />
      <Container className="max-w-3xl py-10 md:py-14">
        {sections.map((s) => (
          <section key={s.h} className="mb-8">
            <h2 className="mb-2 text-xl font-bold text-navy">{s.h}</h2>
            <p className="whitespace-pre-line leading-8 text-muted-foreground">{s.p}</p>
          </section>
        ))}
      </Container>
    </>
  );
}
