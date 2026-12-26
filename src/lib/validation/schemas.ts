import { z } from "zod";
import { EGYPT_GOVERNORATES } from "@/lib/shop/types";

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);
const optional = (max: number) => z.string().trim().max(max).optional().transform((v) => (v ? v : undefined));

export const cartLinesSchema = z.array(z.object({ id: z.uuid(), qty: z.number().int().min(1).max(10000) })).max(100);

export const phoneSchema = z.string().trim().regex(/^\+?[0-9][0-9\s-]{7,17}$/, "invalid_phone");
const governorates = EGYPT_GOVERNORATES.map((g) => g.en) as [string, ...string[]];

export const shippingSchema = z.object({
  first_name: trimmed(1, 60), last_name: trimmed(1, 60), company: optional(120),
  country: z.literal("Egypt").default("Egypt"),
  street: trimmed(3, 200), apartment: optional(120), city: trimmed(2, 80),
  governorate: z.enum(governorates), phone: phoneSchema, email: z.email().max(160), notes: optional(500),
});

export const paymentMethodSchema = z.enum(["instapay", "orange_cash"]);
export const lang = z.enum(["en", "ar"]).default("en");

export const loginSchema = z.object({ email: z.email().max(160), password: z.string().min(1).max(200) });
export const registerSchema = z.object({
  full_name: trimmed(2, 100), email: z.email().max(160), phone: phoneSchema,
  password: z.string().min(10, "weak_password").max(200).regex(/[A-Za-z]/, "weak_password").regex(/[0-9]/, "weak_password"),
});

export const addressSchema = z.object({
  label: trimmed(1, 40), first_name: trimmed(1, 60), last_name: trimmed(1, 60), company: optional(120),
  street: trimmed(3, 200), apartment: optional(120), city: trimmed(2, 80), governorate: z.enum(governorates), phone: phoneSchema,
});

export const buyRequestSchema = z.object({
  product_name: trimmed(2, 160), quantity: z.coerce.number().int().min(1).max(100000),
  description: optional(1000), contact: trimmed(5, 160), university: optional(160),
});
export const sellRequestSchema = z.object({
  product_name: trimmed(2, 160), description: optional(1500), quantity: z.coerce.number().int().min(1).max(100000),
  asking_price: z.coerce.number().min(0).max(10_000_000).optional(), contact: trimmed(5, 160),
});

export type ActionResult<T = unknown> = ({ ok: true } & T) | { ok: false; message: string; fieldErrors?: Record<string, string> };

export function fieldErrorsOf(err: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const i of err.issues) { const k = String(i.path[0] ?? "_"); if (!out[k]) out[k] = i.message; }
  return out;
}

export const serviceRequestSchema = z.object({
  service: z.string().regex(/^[a-z0-9-]+$/).max(80),
  title: trimmed(3, 160), description: trimmed(10, 4000),
  budget: z.coerce.number().min(0).max(10_000_000).optional(),
  contact_phone: phoneSchema, preferred_contact: z.enum(["whatsapp", "phone", "email"]),
});

export const couponCodeSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,30}$/);
