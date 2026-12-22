import type { ReactNode } from "react";

export function Container({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`container-x ${className}`}>{children}</div>;
}
export function Section({ children, tone = "plain", className = "", id }: { children: ReactNode; tone?: "plain" | "muted" | "navy"; className?: string; id?: string }) {
  const t = { plain: "bg-white", muted: "bg-sky-50", navy: "bg-navy text-white" }[tone];
  return <section id={id} className={`section ${t} ${className}`}><Container>{children}</Container></section>;
}
export function SectionHeader({ eyebrow, title, text, action }: { eyebrow?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4 md:mb-12">
      <div className="max-w-2xl">
        {eyebrow && <p className="mb-2 text-sm font-semibold text-sky md:mb-3">{eyebrow}</p>}
        <h2 className="text-[clamp(1.625rem,2vw+1rem,2.25rem)] font-bold leading-tight text-navy">{title}</h2>
        {text && <p className="mt-3 text-muted-foreground md:mt-4">{text}</p>}
      </div>
      {action}
    </div>
  );
}
export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="circuit-bg border-b border-border">
      <Container className="py-10 md:py-14">
        <h1 className="text-[clamp(2rem,3vw+1rem,3rem)] font-bold leading-tight text-navy">{title}</h1>
        {subtitle && <p className="mt-3 max-w-2xl text-muted-foreground">{subtitle}</p>}
      </Container>
    </div>
  );
}
