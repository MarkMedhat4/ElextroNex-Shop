import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit } from "@/lib/security";
import { MAX_UPLOAD_BYTES } from "@/lib/import/config";
import { sniffKind } from "@/lib/import/integrity";
import { adminApi, ApiError, must, uuid, type Db } from "@/lib/import/server";

const BUCKET = "product-images";
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sign"), itemId: z.uuid(), ext: z.enum(["webp", "jpg", "png"]) }),
  z.object({ action: z.literal("confirm"), itemId: z.uuid(), ext: z.enum(["webp", "jpg", "png"]), width: z.number().int().positive(), height: z.number().int().positive() }),
  z.object({ action: z.literal("fail"), itemId: z.uuid(), error: z.string().max(300) }),
  z.object({ action: z.literal("finish") }),
]);

async function approvedItem(db: Db, batch: string, id: string) {
  const it = must(await db.from("import_items").select("id,status,approved_at,product_id,sha256,attempts,image_id").eq("batch_id", batch).eq("id", id).maybeSingle());
  if (!it) throw new ApiError("Item not found", 404);
  if (it.status === "imported") return { ...it, done: true as const };
  if (!it.approved_at || !["approved", "uploading", "failed"].includes(it.status)) throw new ApiError("This image has not been approved", 409);
  if (!it.product_id || !it.sha256) throw new ApiError("No product is linked to this image", 409);
  return { ...it, done: false as const };
}
/** The path is derived on the server from the approved record, never taken from the browser. */
const pathFor = (productId: string, sha: string, ext: string) => `products/${productId}/${sha.slice(0, 32)}.${ext}`;

export function POST(req: Request, ctx: RouteContext<"/api/admin/import/batches/[id]/upload">) {
  return adminApi(req, body, async ({ db, adminId, body }) => {
    const batch = uuid.parse((await ctx.params).id);
    if (body.action === "finish") {
      const open = (await db.from("import_items").select("id", { count: "exact", head: true }).eq("batch_id", batch).in("status", ["pending", "processing", "matched", "needs_review", "approved", "uploading", "failed"])).count ?? 0;
      must(await db.from("import_batches").update(open ? { status: "review" } : { status: "completed", completed_at: new Date().toISOString() }).eq("id", batch));
      await audit(adminId, "import.upload.finish", "import_batch", batch, { remaining: open });
      revalidatePath("/", "layout");
      return { remaining: open };
    }
    if (body.action === "fail") {
      must(await db.from("import_items").update({ status: "failed", error: body.error }).eq("batch_id", batch).eq("id", body.itemId).neq("status", "imported").not("approved_at", "is", null));
      return;
    }
    const it = await approvedItem(db, batch, body.itemId);
    if (it.done) return { done: true };
    const path = pathFor(it.product_id!, it.sha256!, body.ext);

    if (body.action === "sign") {
      // Already attached to this product? Record it without uploading again.
      const same = must(await db.from("product_images").select("storage_path,width,height,size_bytes,mime_type").eq("product_id", it.product_id!).eq("sha256", it.sha256!).maybeSingle());
      if (same) {
        must(await db.rpc("commit_import_image", { p_item: it.id, p_path: same.storage_path, p_width: same.width, p_height: same.height, p_size: same.size_bytes, p_mime: same.mime_type }));
        return { done: true };
      }
      const signed = await db.storage.from(BUCKET).createSignedUploadUrl(path, { upsert: true });
      if (signed.error) throw new ApiError(`Storage refused the upload: ${signed.error.message}`, 502);
      must(await db.from("import_items").update({ status: "uploading", attempts: it.attempts + 1, error: null }).eq("id", it.id));
      must(await db.from("import_batches").update({ status: "uploading" }).eq("id", batch));
      return { done: false, path, token: signed.data.token };
    }

    // confirm: verify what actually landed in storage before recording it
    const dl = await db.storage.from(BUCKET).download(path);
    if (dl.error || !dl.data) throw new ApiError("Uploaded file not found in storage", 502);
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    const kind = sniffKind(bytes);
    if (!kind || bytes.length > MAX_UPLOAD_BYTES) {
      await db.storage.from(BUCKET).remove([path]); // only the object this request just created
      throw new ApiError("Uploaded file is not a valid image", 422);
    }
    must(await db.rpc("commit_import_image", { p_item: it.id, p_path: path, p_width: body.width, p_height: body.height, p_size: bytes.length, p_mime: `image/${kind}` }));
    return { done: true };
  });
}
