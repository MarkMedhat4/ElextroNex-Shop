"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env";
import { isAdminUser } from "@/lib/auth";
import { audit, clientIp, rateLimit } from "@/lib/security";
import type { ActionResult } from "@/lib/validation/schemas";

const GENERIC = "Invalid username or password.";

/** Maps the admin username (e.g. ENG:MARKMEDHAT) to the private admin login identity held in env. */
export async function adminLogin(_: unknown, fd: FormData): Promise<ActionResult> {
  const username = String(fd.get("username") ?? "").trim();
  const password = String(fd.get("password") ?? "");
  const ip = await clientIp();
  if (!(await rateLimit(`admin-login:${ip}`, 8, 900))) return { ok: false, message: "Too many attempts. Try again in 15 minutes." };
  const env = serverEnv();
  if (username.toLowerCase() !== env.ADMIN_USERNAME.toLowerCase() || !password) return { ok: false, message: GENERIC };
  const sb = await createClient();
  const { data, error } = await sb.auth.signInWithPassword({ email: env.ADMIN_LOGIN_EMAIL, password });
  if (error || !data.user) return { ok: false, message: GENERIC };
  if (!(await isAdminUser(data.user.id))) { await sb.auth.signOut(); return { ok: false, message: GENERIC }; }
  await audit(data.user.id, "admin.login", "admin", data.user.id);
  redirect("/admin");
}

export async function adminLogout() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/admin/login");
}
