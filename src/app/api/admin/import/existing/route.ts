import { z } from "zod";
import { adminApi, must } from "@/lib/import/server";

/** Images uploaded before the importer have no hashes; the admin browser computes them once. */
export function GET(req: Request) {
  return adminApi(req, null, async ({ db }) => {
    const rows = must(await db.from("product_images").select("id,storage_path").or("sha256.is.null,phash.is.null").order("created_at").limit(1000));
    return { images: rows };
  });
}
const body = z.object({ id: z.uuid(), sha256: z.string().regex(/^[0-9a-f]{64}$/), phash: z.string().regex(/^[0-9a-f]{16}$/) });
export function POST(req: Request) {
  return adminApi(req, body, async ({ db, body }) => {
    const res = await db.from("product_images").update({ sha256: body.sha256, phash: body.phash }).eq("id", body.id);
    // 23505: the same file is already attached to this product twice; keep both rows, hash only one.
    if (res.error && res.error.code === "23505") must(await db.from("product_images").update({ phash: body.phash }).eq("id", body.id));
    else must(res);
  });
}
