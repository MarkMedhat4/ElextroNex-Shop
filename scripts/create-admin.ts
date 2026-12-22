/**
 * Creates (or updates) the ElectroNex admin account. No password is stored in the repository.
 *   npm run admin:create
 * Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_USERNAME, ADMIN_LOGIN_EMAIL from env.
 * Password: ADMIN_PASSWORD env var, or typed (hidden) at the prompt.
 */
import { createClient } from "@supabase/supabase-js";
import readline from "node:readline";
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());
export function passwordProblems(p: string): string[] {
  const out: string[] = [];
  if (p.length < 12) out.push("at least 12 characters");
  if (!/[a-z]/.test(p)) out.push("a lowercase letter");
  if (!/[A-Z]/.test(p)) out.push("an uppercase letter");
  if (!/\d/.test(p)) out.push("a digit");
  if (!/[^A-Za-z0-9]/.test(p)) out.push("a symbol");
  return out;
}

function promptHidden(q: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    // Mute echo of typed characters.
    (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => { if (s.includes(q)) process.stdout.write(s); };
    rl.question(q, (a) => { rl.close(); process.stdout.write("\n"); resolve(a); });
  });
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const username = process.env.ADMIN_USERNAME || "ENG:MARKMEDHAT", email = process.env.ADMIN_LOGIN_EMAIL;
  if (!url || !key || !email) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and ADMIN_LOGIN_EMAIL.");
  const password = process.env.ADMIN_PASSWORD || (await promptHidden("Admin password: "));
  const problems = passwordProblems(password);
  if (problems.length) throw new Error(`Weak password. Needs: ${problems.join(", ")}.`);

  const sb = createClient(url, key, { auth: { persistSession: false } });
  let userId: string | undefined;
  const created = await sb.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) {
    const list = await sb.auth.admin.listUsers({ page: 1, perPage: 1000 });
    userId = list.data?.users.find((u) => u.email?.toLowerCase() === email.toLowerCase())?.id;
    if (!userId) throw created.error;
    const upd = await sb.auth.admin.updateUserById(userId, { password, email_confirm: true });
    if (upd.error) throw upd.error;
    console.log("Existing auth user found: password updated.");
  } else userId = created.data.user.id;

  const { error } = await sb.from("admin_users").upsert({ user_id: userId, username }, { onConflict: "user_id" });
  if (error) throw error;
  console.log(`Admin "${username}" is ready. Sign in at /admin/login. Enable MFA and change the password before launch.`);
}
if (require.main === module || process.argv[1]?.endsWith("create-admin.ts")) main().catch((e) => { console.error(e.message ?? e); process.exit(1); });
