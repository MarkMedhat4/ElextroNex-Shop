"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { loginSchema, registerSchema, addressSchema, phoneSchema, fieldErrorsOf, lang as langSchema, type ActionResult } from "@/lib/validation/schemas";
import { clientIp, rateLimit } from "@/lib/security";
import { requireUser } from "@/lib/auth";
import { getDictionary } from "@/lib/i18n";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const str = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : "");

export async function loginAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const t = getDictionary(lang);
  const parsed = loginSchema.safeParse({ email: str(fd, "email"), password: str(fd, "password") });
  if (!parsed.success) return { ok: false, message: t.account.invalid };
  const ip = await clientIp();
  if (!(await rateLimit(`login:${ip}`, 20, 600)) || !(await rateLimit(`login:${parsed.data.email.toLowerCase()}`, 8, 600))) return { ok: false, message: t.account.tooMany };
  const sb = await createClient();
  const { error } = await sb.auth.signInWithPassword(parsed.data);
  if (error) return { ok: false, message: t.account.invalid }; // never reveal whether the email exists
  const next = str(fd, "next");
  redirect(next.startsWith(`/${lang}/`) && !next.startsWith("//") ? next : `/${lang}/account`);
}

export async function registerAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const t = getDictionary(lang);
  const parsed = registerSchema.safeParse({ full_name: str(fd, "full_name"), email: str(fd, "email"), phone: str(fd, "phone"), password: str(fd, "password") });
  if (!parsed.success) return { ok: false, message: t.common.error, fieldErrors: fieldErrorsOf(parsed.error) };
  if (!(await rateLimit(`register:${await clientIp()}`, 10, 3600))) return { ok: false, message: t.account.tooMany };
  const sb = await createClient();
  const { data, error } = await sb.auth.signUp({ email: parsed.data.email, password: parsed.data.password, options: { data: { full_name: parsed.data.full_name, phone: parsed.data.phone } } });
  if (error) return { ok: false, message: t.common.error };
  if (data.session) redirect(`/${lang}/account`);
  return { ok: true };
}

export async function logoutAction(fd: FormData) {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const sb = await createClient();
  await sb.auth.signOut();
  redirect(`/${lang}`);
}

export async function updateProfileAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const t = getDictionary(lang);
  const user = await requireUser(lang);
  const parsed = z.object({ full_name: z.string().trim().min(2).max(100), phone: phoneSchema }).safeParse({ full_name: str(fd, "full_name"), phone: str(fd, "phone") });
  if (!parsed.success) return { ok: false, message: t.common.error, fieldErrors: fieldErrorsOf(parsed.error) };
  const { error } = await createAdminClient().from("profiles").update({ ...parsed.data, preferred_lang: lang }).eq("id", user.id);
  if (error) return { ok: false, message: t.common.error };
  revalidatePath(`/${lang}/account`, "layout");
  return { ok: true };
}

export async function addAddressAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const t = getDictionary(lang);
  const user = await requireUser(lang);
  const parsed = addressSchema.safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { ok: false, message: t.common.error, fieldErrors: fieldErrorsOf(parsed.error) };
  const admin = createAdminClient();
  const { count } = await admin.from("customer_addresses").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= 10) return { ok: false, message: t.common.error };
  const { error } = await admin.from("customer_addresses").insert({ ...parsed.data, user_id: user.id, is_default: (count ?? 0) === 0 });
  if (error) return { ok: false, message: t.common.error };
  revalidatePath(`/${lang}/account`, "layout");
  return { ok: true };
}

export async function deleteAddressAction(fd: FormData) {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const user = await requireUser(lang);
  const id = z.uuid().safeParse(str(fd, "id"));
  if (id.success) await createAdminClient().from("customer_addresses").delete().eq("id", id.data).eq("user_id", user.id);
  revalidatePath(`/${lang}/account`, "layout");
}
