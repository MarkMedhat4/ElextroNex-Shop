import type { ComponentProps, ReactNode } from "react";

export const inputCls = "h-11 w-full rounded-lg border border-border bg-white px-3 text-sm text-foreground placeholder:text-muted-foreground/70 focus:border-navy focus:outline-none focus:ring-2 focus:ring-sky/40 disabled:bg-muted";

export function Field({ label, error, hint, children, htmlFor }: { label: string; error?: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">{label}</label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
export function Input(p: ComponentProps<"input">) { return <input {...p} className={`${inputCls} ${p.className ?? ""}`} />; }
export function Textarea(p: ComponentProps<"textarea">) { return <textarea {...p} className={`${inputCls} h-auto min-h-28 py-2 ${p.className ?? ""}`} />; }
export function Select(p: ComponentProps<"select">) { return <select {...p} className={`${inputCls} ${p.className ?? ""}`} />; }

export function Alert({ kind = "info", children }: { kind?: "info" | "error" | "success"; children: ReactNode }) {
  const c = { info: "border-sky/40 bg-sky-50 text-navy", error: "border-danger/30 bg-red-50 text-danger", success: "border-success/30 bg-emerald-50 text-success" }[kind];
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm ${c}`}>{children}</div>;
}
