/* Signed, short-lived private URLs: next/image optimization would cache/proxy them, so a plain <img> is intentional. */
/* eslint-disable @next/next/no-img-element */
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, card } from "@/components/admin/ui";
import { formatEgp } from "@/lib/money";
import { getNotes } from "@/lib/internal-notes";
import { Button } from "@/components/ui/button";
import { Input, Textarea, Select } from "@/components/ui/fields";
import { proposeExtraShipping, reviewPayment, updateOrder } from "@/app/actions/admin";

const STATUS = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

export default async function AdminOrder({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin("orders");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = createAdminClient();
  const [{ data: o }, { data: items }, { data: proofs }, { data: pay }] = await Promise.all([
    db.from("orders").select("*").eq("id", id).maybeSingle(),
    db.from("order_items").select("*").eq("order_id", id).order("sku"),
    db.from("payment_proofs").select("id,storage_path,uploaded_at").eq("order_id", id).order("uploaded_at", { ascending: false }),
    db.from("payments").select("status,rejection_reason").eq("order_id", id).maybeSingle(),
  ]);
  if (!o) notFound();
  const note = (await getNotes(db, "orders", [id])).get(id) ?? o.admin_notes ?? "";
  // Short-lived (5 min) signed URLs for private payment evidence; only generated after admin authorization above.
  const signed = await Promise.all((proofs ?? []).map(async (p) => ({ ...p, url: (await db.storage.from("payment-proofs").createSignedUrl(p.storage_path, 300)).data?.signedUrl ?? null })));
  return (
    <>
      <AdminTitle title={`Order ${o.order_no}`} action={<a className="font-semibold text-navy underline" href={`/api/orders/${o.id}/invoice?lang=en`}>Invoice PDF (EN)</a>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="flex flex-col gap-6">
          <section className={card}>
            <h2 className="mb-3 font-bold text-navy">Customer</h2>
            <p>{o.first_name} {o.last_name}{o.company ? ` — ${o.company}` : ""}</p><p dir="ltr" className="text-start">{o.phone} · {o.email}</p>
            <p className="mt-2 text-muted-foreground">{[o.street, o.apartment, o.city, o.governorate, o.country].filter(Boolean).join(", ")}</p>
            {o.customer_notes && <p className="mt-3 rounded bg-sky-50 p-3 text-sm"><b>Customer note:</b> {o.customer_notes}</p>}
            <a className="mt-3 inline-block text-sm font-semibold text-navy underline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${o.phone.replace(/\D/g, "").replace(/^0/, "20")}`}>Contact on WhatsApp</a>
          </section>
          <section className={card}>
            <h2 className="mb-3 font-bold text-navy">Items</h2>
            <ul className="divide-y divide-border text-sm">{(items ?? []).map((i) => <li key={i.id} className="flex justify-between py-2"><span>{i.name_en} <span className="text-xs text-muted-foreground" dir="ltr">({i.sku}) × {i.quantity} @ {formatEgp(i.unit_price_cents)}</span></span><b>{formatEgp(i.line_total_cents)}</b></li>)}</ul>
            <dl className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatEgp(o.subtotal_cents)}</dd></div>{o.discount_cents > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>−{formatEgp(o.discount_cents)}</dd></div>}<div className="flex justify-between"><dt>Delivery</dt><dd>{formatEgp(o.shipping_cents)}</dd></div>
              {o.extra_shipping_status !== "none" && <div className="flex justify-between"><dt>Extra shipping ({o.extra_shipping_status})</dt><dd>{formatEgp(o.extra_shipping_cents)}</dd></div>}
              <div className="flex justify-between text-base font-bold text-navy"><dt>Total</dt><dd>{formatEgp(o.total_cents)}</dd></div>
            </dl>
          </section>
          <section className={card}>
            <h2 className="mb-3 font-bold text-navy">Payment proofs</h2>
            {!signed.length ? <p className="text-sm text-muted-foreground">No screenshot uploaded yet.</p> : (
              <ul className="grid gap-4 sm:grid-cols-2">{signed.map((p) => <li key={p.id}>{p.url ? <a href={p.url} target="_blank" rel="noopener noreferrer"><img src={p.url} alt="Payment screenshot" className="max-h-80 w-full rounded-lg border border-border object-contain" /></a> : "Unavailable"}<p className="mt-1 text-xs text-muted-foreground">{new Date(p.uploaded_at).toLocaleString("en-GB")}</p></li>)}</ul>
            )}
            <p className="mt-3 text-xs text-muted-foreground">Links expire after 5 minutes. Reload to refresh.</p>
          </section>
        </div>
        <div className="flex flex-col gap-6">
          <section className={card}>
            <h2 className="mb-3 font-bold text-navy">Payment: {o.payment_status} <span className="text-sm font-normal text-muted-foreground">({o.payment_method})</span></h2>
            {pay?.rejection_reason && <p className="mb-3 text-sm text-danger">Reason: {pay.rejection_reason}</p>}
            <form action={reviewPayment} className="flex flex-col gap-3"><input type="hidden" name="id" value={o.id} />
              <Input name="reason" placeholder="Rejection reason (required to reject)" maxLength={300} />
              <div className="flex flex-wrap gap-2">
                <Button name="decision" value="paid" size="sm">Approve</Button><Button name="decision" value="rejected" size="sm" variant="danger">Reject</Button>
                <Button name="decision" value="refunded" size="sm" variant="outline">Refunded</Button><Button name="decision" value="unpaid" size="sm" variant="ghost">Reset</Button>
              </div>
            </form>
          </section>
          <section className={card}>
            <h2 className="mb-3 font-bold text-navy">Order status</h2>
            <form action={updateOrder} className="flex flex-col gap-3"><input type="hidden" name="id" value={o.id} />
              <Select name="status" defaultValue={o.status}>{STATUS.map((s) => <option key={s}>{s}</option>)}</Select>
              <Input name="tracking" defaultValue={o.tracking_number ?? ""} placeholder="Aramex tracking number" maxLength={80} dir="ltr" />
              <Textarea name="notes" defaultValue={note} placeholder="Internal notes (never shown to customer)" maxLength={2000} />
              <Button>Save</Button>
              <p className="text-xs text-muted-foreground">Cancelling restores tracked stock.</p>
            </form>
          </section>
          <section className={card}>
            <h2 className="mb-3 font-bold text-navy">Additional shipping</h2>
            <p className="mb-3 text-xs text-muted-foreground">The customer must accept before it is added to the total.</p>
            <form action={proposeExtraShipping} className="flex gap-2"><input type="hidden" name="id" value={o.id} /><Input name="amount" placeholder="EGP" inputMode="decimal" required dir="ltr" /><Button variant="outline">Propose</Button></form>
          </section>
        </div>
      </div>
    </>
  );
}
