import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { AdminTitle, card } from "@/components/admin/ui";
import { updateRequest } from "@/app/actions/admin";
import { getNotes } from "@/lib/internal-notes";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/fields";
import { formatEgp } from "@/lib/money";

export const metadata = { title: "Buy & Sell requests" };
const ST = ["new", "in_review", "approved", "rejected", "closed"];

async function signedUrls(db: ReturnType<typeof createAdminClient>, paths: string[]) {
  const out: string[] = [];
  for (const p of paths.slice(0, 5)) { const r = await db.storage.from("request-uploads").createSignedUrl(p, 300); if (r.data?.signedUrl) out.push(r.data.signedUrl); }
  return out;
}

export default async function AdminRequests() {
  await requireAdmin("requests");
  const db = createAdminClient();
  const [{ data: buy }, { data: sell }] = await Promise.all([
    db.from("buy_requests").select("*").order("created_at", { ascending: false }).limit(100),
    db.from("sell_requests").select("*").order("created_at", { ascending: false }).limit(100),
  ]);
  const wa = (c: string) => (/^[+\d\s-]{8,}$/.test(c) ? `https://wa.me/${c.replace(/\D/g, "").replace(/^0/, "20")}` : null);
  const [buyNotes, sellNotes] = await Promise.all([getNotes(db, "buy_requests", (buy ?? []).map((b) => b.id)), getNotes(db, "sell_requests", (sell ?? []).map((s) => s.id))]);
  const Form = ({ kind, id, status, notes }: { kind: string; id: string; status: string; notes: string | null }) => (
    <form action={updateRequest} className="mt-3 flex flex-col gap-2"><input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} />
      <div className="flex gap-2"><Select name="status" defaultValue={status}>{ST.map((s) => <option key={s}>{s}</option>)}</Select><Button size="md">Save</Button></div>
      <Textarea name="notes" defaultValue={notes ?? ""} placeholder="Internal notes" className="min-h-16" maxLength={2000} /></form>
  );
  const buyImgs = await Promise.all((buy ?? []).map((b) => (b.image_path ? signedUrls(db, [b.image_path]) : Promise.resolve([]))));
  const sellImgs = await Promise.all((sell ?? []).map((s) => signedUrls(db, s.image_paths ?? [])));
  return (
    <>
      <AdminTitle title="Buy & Sell requests" />
      <h2 className="mb-3 text-lg font-bold text-navy">Buy requests ({buy?.length ?? 0})</h2>
      <div className="mb-10 grid gap-4 lg:grid-cols-2">{(buy ?? []).map((b, i) => (
        <article key={b.id} className={card}><p className="font-semibold text-navy">{b.product_name} × {b.quantity}</p><p className="text-sm text-muted-foreground">{b.description}</p><p className="mt-2 text-sm" dir="auto">{b.contact}{b.university ? ` · ${b.university}` : ""}</p>
          {wa(b.contact) && <a className="text-sm font-semibold text-navy underline" target="_blank" rel="noopener noreferrer" href={wa(b.contact)!}>WhatsApp</a>}
          {buyImgs[i].map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="mt-2 block text-sm underline">View image</a>)}
          <Form kind="buy" id={b.id} status={b.status} notes={buyNotes.get(b.id) ?? b.admin_notes} /></article>))}</div>
      <h2 className="mb-3 text-lg font-bold text-navy">Sell requests ({sell?.length ?? 0})</h2>
      <div className="grid gap-4 lg:grid-cols-2">{(sell ?? []).map((s, i) => (
        <article key={s.id} className={card}><p className="font-semibold text-navy">{s.product_name} × {s.quantity}{s.asking_price_cents !== null && ` — asking ${formatEgp(s.asking_price_cents)}`}</p><p className="text-sm text-muted-foreground">{s.description}</p><p className="mt-2 text-sm" dir="auto">{s.contact}</p>
          {wa(s.contact) && <a className="text-sm font-semibold text-navy underline" target="_blank" rel="noopener noreferrer" href={wa(s.contact)!}>WhatsApp</a>}
          {sellImgs[i].map((u) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="mt-2 block text-sm underline">View image</a>)}
          <Form kind="sell" id={s.id} status={s.status} notes={sellNotes.get(s.id) ?? s.admin_notes} /></article>))}</div>
    </>
  );
}
