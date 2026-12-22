"use server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth";
import { buyRequestSchema, sellRequestSchema, fieldErrorsOf, lang as langSchema, type ActionResult } from "@/lib/validation/schemas";
import { checkImageFile } from "@/lib/uploads";
import { clientIp, rateLimit } from "@/lib/security";
import { getDictionary } from "@/lib/i18n";
import { toPiastres } from "@/lib/money";

const str = (fd: FormData, k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string) : "");
const BUCKET = "request-uploads";

export async function submitBuyRequest(_: unknown, fd: FormData): Promise<ActionResult> {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const t = getDictionary(lang);
  const parsed = buyRequestSchema.safeParse({ product_name: str(fd, "product_name"), quantity: str(fd, "quantity"), description: str(fd, "description"), contact: str(fd, "contact"), university: str(fd, "university") });
  if (!parsed.success) return { ok: false, message: t.common.error, fieldErrors: fieldErrorsOf(parsed.error) };
  if (!(await rateLimit(`buy:${await clientIp()}`, 8, 3600))) return { ok: false, message: t.account.tooMany };
  const admin = createAdminClient();
  let image_path: string | null = null;
  const file = fd.get("image");
  if (file instanceof File && file.size > 0) {
    const chk = await checkImageFile(file);
    if (!chk.ok) return { ok: false, message: t.common.error, fieldErrors: { image: chk.reason } };
    image_path = chk.path("buy");
    const { error } = await admin.storage.from(BUCKET).upload(image_path, chk.bytes, { contentType: chk.mime, upsert: false });
    if (error) return { ok: false, message: t.common.error };
  }
  const user = await getUser();
  const { error } = await admin.from("buy_requests").insert({ ...parsed.data, user_id: user?.id ?? null, image_path });
  return error ? { ok: false, message: t.common.error } : { ok: true };
}

export async function submitSellRequest(_: unknown, fd: FormData): Promise<ActionResult> {
  const lang = langSchema.catch("en").parse(str(fd, "lang"));
  const t = getDictionary(lang);
  const parsed = sellRequestSchema.safeParse({ product_name: str(fd, "product_name"), description: str(fd, "description"), quantity: str(fd, "quantity"), asking_price: str(fd, "asking_price") || undefined, contact: str(fd, "contact") });
  if (!parsed.success) return { ok: false, message: t.common.error, fieldErrors: fieldErrorsOf(parsed.error) };
  if (!(await rateLimit(`sell:${await clientIp()}`, 8, 3600))) return { ok: false, message: t.account.tooMany };
  const admin = createAdminClient();
  const files = fd.getAll("images").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 5);
  const paths: string[] = [];
  for (const f of files) {
    const chk = await checkImageFile(f);
    if (!chk.ok) return { ok: false, message: t.common.error, fieldErrors: { images: chk.reason } };
    const p = chk.path("sell");
    const { error } = await admin.storage.from(BUCKET).upload(p, chk.bytes, { contentType: chk.mime, upsert: false });
    if (error) return { ok: false, message: t.common.error };
    paths.push(p);
  }
  const user = await getUser();
  const { asking_price, ...rest } = parsed.data;
  const { error } = await admin.from("sell_requests").insert({ ...rest, asking_price_cents: asking_price === undefined ? null : toPiastres(asking_price), user_id: user?.id ?? null, image_paths: paths });
  return error ? { ok: false, message: t.common.error } : { ok: true };
}
