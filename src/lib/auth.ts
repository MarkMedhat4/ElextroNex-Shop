import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { can, toRole, type Capability, type Role } from "@/lib/admin-roles";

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

/** The admin's role, or null when the user is not in admin_users (checked with the service role). */
export async function getAdminRole(userId: string): Promise<Role | null> {
  const { data } = await createAdminClient().from("admin_users").select("*").eq("user_id", userId).maybeSingle();
  return data ? toRole((data as { role?: unknown }).role) : null;
}

export async function isAdminUser(userId: string): Promise<boolean> {
  return (await getAdminRole(userId)) !== null;
}

/**
 * Server-side admin authorization. Call in EVERY admin page.
 * Signed-out and non-admin users go to the login page; an admin without the capability goes to the overview.
 */
export async function requireAdmin(cap?: Capability) {
  const user = await getUser();
  const role = user ? await getAdminRole(user.id) : null;
  if (!user || !role) redirect("/admin/login");
  if (cap && !can(role, cap)) redirect("/admin?denied=1");
  return Object.assign(user, { role });
}

/** For route handlers / actions that must not redirect. */
export async function getAdminOrNull(cap?: Capability) {
  const user = await getUser();
  const role = user ? await getAdminRole(user.id) : null;
  if (!user || !role || (cap && !can(role, cap))) return null;
  return Object.assign(user, { role });
}
