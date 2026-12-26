import "server-only";
import { z } from "zod";
import { getAdminOrNull } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ExistingImage, MatchProduct } from "./match";

export type Db = ReturnType<typeof createAdminClient>;
export class ApiError extends Error { constructor(message: string, public status = 400) { super(message); } }

/** Admin check + same-origin check + Zod validation for every importer route. */
export async function adminApi<T>(req: Request, schema: z.ZodType<T> | null, run: (ctx: { db: Db; adminId: string; body: T }) => Promise<unknown>) {
  try {
    const admin = await getAdminOrNull("catalog");
    if (!admin) return Response.json({ error: "Forbidden" }, { status: 403 });
    let body = undefined as T;
    if (req.method !== "GET") {
      if (!assertSameOrigin(req)) return Response.json({ error: "Bad origin" }, { status: 403 });
      const parsed = schema!.safeParse(await req.json().catch(() => null));
      if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
      body = parsed.data;
    }
    const out = await run({ db: createAdminClient(), adminId: admin.id, body });
    return Response.json(out ?? { ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ApiError) return Response.json({ error: e.message }, { status: e.status });
    console.error("import api", e);
    return Response.json({ error: "Server error. Check that migration 0005 has been applied." }, { status: 500 });
  }
}

export function must<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** PostgREST returns at most 1000 rows per request, so page through everything. */
export async function fetchAll<T>(query: (from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const rows = (must(await query(from, from + 999)) ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}

export const allProducts = (db: Db) => fetchAll<MatchProduct>((a, b) => db.from("products").select("id,sku,name_en,name_ar").order("id").range(a, b));
export const hashedImages = (db: Db) => fetchAll<ExistingImage & { sha256: string | null }>((a, b) => db.from("product_images").select("product_id,sha256,phash").order("id").range(a, b));

export const uuid = z.string().uuid();
