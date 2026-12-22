import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const base = "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors duration-150 disabled:opacity-50 disabled:pointer-events-none select-none";
const variants = {
  primary: "bg-navy text-white hover:bg-navy-700 active:bg-navy-700",
  accent: "bg-accent text-navy hover:brightness-95",
  outline: "border border-navy/25 text-navy hover:bg-sky-50 hover:border-navy/50",
  ghost: "text-navy hover:bg-sky-100",
  danger: "bg-danger text-white hover:brightness-110",
} as const;
const sizes = { sm: "h-9 px-3 text-sm", md: "h-11 px-5 text-sm", lg: "h-[52px] px-7 text-base" } as const;

type Common = { variant?: keyof typeof variants; size?: keyof typeof sizes; className?: string; children: ReactNode };
export const btn = (v: keyof typeof variants = "primary", s: keyof typeof sizes = "md", extra = "") => `${base} ${variants[v]} ${sizes[s]} ${extra}`;

export function Button({ variant = "primary", size = "md", className = "", ...p }: Common & ComponentProps<"button">) {
  return <button className={btn(variant, size, className)} {...p} />;
}
export function ButtonLink({ variant = "primary", size = "md", className = "", ...p }: Common & ComponentProps<typeof Link>) {
  return <Link className={btn(variant, size, className)} {...p} />;
}
