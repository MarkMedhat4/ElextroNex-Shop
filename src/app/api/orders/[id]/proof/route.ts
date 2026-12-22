import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/auth";
import { assertSameOrigin, audit, rateLimit } from "@/lib/security";
import { checkImageFile } from "@/lib/uploads";

export const runtime = "nodejs";

/** Customer uploads a payment screenshot to the PRIVATE bucket. Never auto-approves anything. */
export async function POST(req: Request, ctx: RouteContext<"/api/orders/[id]/proof">) {
  if (!assertSameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!(await rateLimit(`proof:${user.id}`, 10, 3600))) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("id,user_id,status,payment_status").eq("id", id).maybeSingle();
  if (!order || order.user_id !== user.id) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (order.status === "cancelled" || order.payment_status === "paid" || order.payment_status === "refunded") return NextResponse.json({ error: "not_allowed" }, { status: 409 });

  const fd = await req.formData().catch(() => null);
  const chk = await checkImageFile(fd?.get("file") ?? null);
  if (!chk.ok) return NextResponse.json({ error: chk.reason }, { status: 400 });

  const { data: payment } = await admin.from("payments").select("id").eq("order_id", id).single();
  if (!payment) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const path = chk.path(`${id}`);
  const up = await admin.storage.from("payment-proofs").upload(path, chk.bytes, { contentType: chk.mime, upsert: false });
  if (up.error) return NextResponse.json({ error: "upload_failed" }, { status: 500 });

  await admin.from("payment_proofs").insert({ order_id: id, payment_id: payment.id, storage_path: path, mime_type: chk.mime, size_bytes: chk.bytes.length, uploaded_by: user.id });
  await admin.from("payments").update({ status: "pending_verification", rejection_reason: null }).eq("id", payment.id);
  await admin.from("orders").update({ payment_status: "pending_verification" }).eq("id", id);
  await audit(user.id, "payment.proof_uploaded", "order", id);
  return NextResponse.json({ ok: true });
}
