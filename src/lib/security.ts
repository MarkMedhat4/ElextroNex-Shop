import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/** Atomic DB-backed rate limit (works across serverless instances). Returns true if allowed. */
export async function rateLimit(key: string, max: number, windowSeconds: number): Promise<boolean> {
  try {
    const { data, error } = await createAdminClient().rpc("rate_limit_hit", { p_key: key, p_window_seconds: windowSeconds, p_max: max });
    if (error) throw error;
    return data === true;
  } catch (e) {
    console.error("rate limit check failed", e instanceof Error ? e.message : e);
    return true; // fail open so an outage never blocks customers; auth endpoints also have Supabase's own limits
  }
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

/** CSRF/origin protection for route handlers that mutate state. */
export function assertSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function audit(actorId: string | null, action: string, entity: string, entityId: string | null, meta: Record<string, unknown> = {}) {
  const ip = await clientIp();
  await createAdminClient().from("audit_logs").insert({ actor_id: actorId, action, entity, entity_id: entityId, meta, ip });
}
