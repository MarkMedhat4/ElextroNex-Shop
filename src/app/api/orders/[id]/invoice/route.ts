import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser, isAdminUser } from "@/lib/auth";
import { renderInvoice } from "@/lib/pdf/invoice";
import { isLocale } from "@/lib/i18n/config";

export const runtime = "nodejs";

/** Authenticated invoice download: owner of the order OR an admin. IDs are unguessable UUIDs and still access-checked. */
export async function GET(req: Request, ctx: RouteContext<"/api/orders/[id]/invoice">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("*").eq("id", id).maybeSingle();
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (order.user_id !== user.id && !(await isAdminUser(user.id))) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const { data: items } = await admin.from("order_items").select("sku,name_en,name_ar,unit_price_cents,quantity,line_total_cents").eq("order_id", id).order("sku");
  const l = new URL(req.url).searchParams.get("lang");
  const lang = isLocale(l) ? l : "en";
  const pdf = await renderInvoice({ order, items: items ?? [] }, lang);
  return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${order.order_no}-${lang}.pdf"`, "Cache-Control": "private, no-store" } });
}
