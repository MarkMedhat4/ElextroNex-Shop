import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminOrNull } from "@/lib/auth";
import { audit } from "@/lib/security";

const csvCell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // neutralize spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const admin = await getAdminOrNull("analytics");
  if (!admin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const u = new URL(req.url);
  const STATUS = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
  const PAY = ["unpaid", "pending_verification", "paid", "rejected", "refunded"];
  let q = createAdminClient().from("orders").select("order_no,created_at,first_name,last_name,phone,email,governorate,city,street,payment_method,payment_status,status,subtotal_cents,shipping_cents,extra_shipping_cents,total_cents,tracking_number");
  const st = u.searchParams.get("status"); const pay = u.searchParams.get("pay");
  if (st && STATUS.includes(st)) q = q.eq("status", st);
  if (pay && PAY.includes(pay)) q = q.eq("payment_status", pay);
  const { data } = await q.order("created_at", { ascending: false }).limit(5000);
  const cols = ["order_no", "created_at", "first_name", "last_name", "phone", "email", "governorate", "city", "street", "payment_method", "payment_status", "status", "subtotal_egp", "shipping_egp", "extra_shipping_egp", "total_egp", "tracking_number"];
  const rows = (data ?? []).map((o) => [o.order_no, o.created_at, o.first_name, o.last_name, o.phone, o.email, o.governorate, o.city, o.street, o.payment_method, o.payment_status, o.status, o.subtotal_cents / 100, o.shipping_cents / 100, o.extra_shipping_cents / 100, o.total_cents / 100, o.tracking_number].map(csvCell).join(","));
  await audit(admin.id, "orders.export", "order", null, { rows: rows.length });
  return new NextResponse("﻿" + [cols.join(","), ...rows].join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="orders.csv"', "Cache-Control": "no-store" } });
}
