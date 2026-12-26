"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAdminOrNull } from "@/lib/auth";
import { audit } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({ productId: z.uuid(), imageId: z.uuid(), op: z.enum(["primary", "order", "unlink"]), order: z.coerce.number().int().min(0).max(999) });

export async function manageImage(fd: FormData) {
  const admin = await getAdminOrNull("catalog");
  if (!admin) throw new Error("FORBIDDEN");
  const p = schema.safeParse(Object.fromEntries(fd));
  if (!p.success) return;
  const { productId, imageId, op, order } = p.data;
  const db = createAdminClient();
  const { data: img } = await db.from("product_images").select("storage_path").eq("id", imageId).eq("product_id", productId).maybeSingle();
  if (!img) return;
  if (op === "primary") await db.from("products").update({ main_image_path: img.storage_path }).eq("id", productId);
  if (op === "order") await db.from("product_images").update({ sort_order: order }).eq("id", imageId);
  if (op === "unlink") {
    await db.from("product_images").delete().eq("id", imageId);
    const { data: next } = await db.from("product_images").select("storage_path").eq("product_id", productId).order("sort_order").limit(1).maybeSingle();
    await db.from("products").update({ main_image_path: next?.storage_path ?? null }).eq("id", productId).eq("main_image_path", img.storage_path);
  }
  await audit(admin.id, `product.image.${op}`, "product", productId, { path: img.storage_path });
  revalidatePath("/", "layout");
}
