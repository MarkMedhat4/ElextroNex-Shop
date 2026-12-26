import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth";
import { assertSameOrigin, audit, rateLimit } from "@/lib/security";
import { sniffAttachment } from "@/lib/uploads";
import { CLOSED_STATUSES, MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS } from "@/lib/services/types";

export const runtime = "nodejs";
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Owner of a request adds one file to the PRIVATE bucket. The type is read from the file's bytes. */
export async function POST(req: Request, ctx: RouteContext<"/api/service-requests/[id]/attachments">) {
  if (!assertSameOrigin(req)) return fail("forbidden", 403);
  const user = await getUser();
  if (!user) return fail("unauthorized", 401);
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return fail("not_found", 404);
  if (!(await rateLimit(`attach:${user.id}`, 30, 3600))) return fail("rate_limited", 429);

  const db = createAdminClient();
  const { data: r } = await db.from("service_requests").select("id,user_id,status").eq("id", id).maybeSingle();
  if (!r || r.user_id !== user.id) return fail("not_found", 404);
  if (CLOSED_STATUSES.includes(r.status)) return fail("not_allowed", 409);
  const { count } = await db.from("service_attachments").select("id", { count: "exact", head: true }).eq("request_id", id);
  if ((count ?? 0) >= MAX_ATTACHMENTS) return fail("too_many", 409);

  const file = (await req.formData().catch(() => null))?.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("missing", 400);
  if (file.size > MAX_ATTACHMENT_BYTES) return fail("too_large", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffAttachment(bytes);
  if (!kind) return fail("bad_type", 400);

  const path = `${id}/${randomUUID()}.${kind.ext}`;
  const up = await db.storage.from("service-attachments").upload(path, bytes, { contentType: kind.mime, upsert: false });
  if (up.error) return fail("upload_failed", 500);
  const name = file.name.replace(/[^\p{L}\p{N}. _()-]/gu, "_").slice(-120) || `file.${kind.ext}`;
  const { error } = await db.from("service_attachments").insert({ request_id: id, storage_path: path, original_name: name, mime_type: kind.mime, size_bytes: bytes.length, uploaded_by: user.id });
  if (error) {
    await db.storage.from("service-attachments").remove([path]); // only the object this request just created
    return fail("upload_failed", 500);
  }
  await audit(user.id, "service.attachment", "service_request", id);
  return NextResponse.json({ ok: true });
}
