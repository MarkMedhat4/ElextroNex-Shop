import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";

export async function getUser() {
  if (!isSupabaseConfigured()) return null; // unconfigured environment: nobody is signed in (fails closed for admin)
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export async function requireUser(lang: string) {
  const user = await getUser();
  if (!user) redirect(`/${lang}/account/login`);
  return user;
}

/** True only if the user id exists in admin_users (checked with the service role). */
export async function isAdminUser(userId: string): Promise<boolean> {
  const { data } = await createAdminClient().from("admin_users").select("user_id").eq("user_id", userId).maybeSingle();
  return Boolean(data);
}

/** Server-side admin authorization. Call in EVERY admin page, action and route. */
export async function requireAdmin() {
  const user = await getUser();
  if (!user || !(await isAdminUser(user.id))) redirect("/admin/login");
  return user;
}

/** For route handlers / actions that must not redirect. */
export async function getAdminOrNull() {
  const user = await getUser();
  if (!user || !(await isAdminUser(user.id))) return null;
  return user;
}
