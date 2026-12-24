"use client";
/* eslint-disable @next/next/no-img-element -- thumbnails are small data URLs */
import { useEffect, useState } from "react";
import { Check, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Input } from "@/components/ui/fields";
import { STATUSES, STATUS_LABEL, type ImportItem, type ItemStatus } from "@/lib/import/config";
import { productImageUrl } from "@/lib/shop/types";
import { api } from "./client";

interface Count { status: ItemStatus; duplicate: boolean; approved: boolean; n: number }
interface Page { items: ImportItem[]; total: number; page: number; pageSize: number; counts: Count[]; batch: { total_files: number } }
const tone: Record<ItemStatus, string> = {
  pending: "bg-muted text-muted-foreground", processing: "bg-sky-100 text-navy", matched: "bg-sky-100 text-navy", needs_review: "bg-amber-100 text-warning",
  approved: "bg-emerald-100 text-success", uploading: "bg-sky-100 text-navy", imported: "bg-emerald-100 text-success", failed: "bg-red-100 text-danger", rejected: "bg-muted text-muted-foreground",
};

export function Review({ batchId, version, onChange, busy }: { batchId: string; version: number; onChange: () => void; busy: boolean }) {
  const base = `/api/admin/import/batches/${batchId}/items`;
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [choosing, setChoosing] = useState<string[] | null>(null);

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => {
      api<Page>(`${base}?filter=${filter}&page=${page}&q=${encodeURIComponent(q)}`)
        .then((d) => { if (live) { setData(d); setError(""); } })
        .catch((e: Error) => live && setError(e.message));
    }, 200);
    return () => { live = false; clearTimeout(t); };
  }, [base, filter, page, q, version]);

  async function act(body: Record<string, unknown>) {
    setNote("");
    try {
      const r = await api<{ changed?: number; created?: number }>(base, body);
      if (r.changed !== undefined) setNote(`${r.changed} images updated${r.created ? `, ${r.created} draft products created` : ""}.`);
      setPicked(new Set()); setChoosing(null); onChange();
    } catch (e) { setError((e as Error).message); }
  }

  const count = (f: (c: Count) => boolean) => (data?.counts ?? []).filter(f).reduce((a, c) => a + Number(c.n), 0);
  const tabs = [
    { id: "all", label: "All", n: count(() => true) },
    ...STATUSES.map((s) => ({ id: s, label: STATUS_LABEL[s], n: count((c) => c.status === s) })).filter((t) => t.n || ["needs_review", "matched", "approved", "imported", "failed"].includes(t.id)),
    { id: "duplicates", label: "Duplicates", n: count((c) => c.duplicate) },
    { id: "unmatched", label: "Unmatched", n: null },
  ];
  const ids = [...picked];
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const onPage = data?.items ?? [];

  return (
    <section aria-label="Image review" className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
        {tabs.map((t) => (
          <button key={t.id} type="button" aria-pressed={filter === t.id} onClick={() => { setFilter(t.id); setPage(1); setPicked(new Set()); }}
            className={`min-h-9 rounded-full border px-3 text-sm font-medium ${filter === t.id ? "border-navy bg-navy text-white" : "border-border bg-white text-navy hover:bg-sky-50"}`}>
            {t.label}{t.n !== null && <span className="ms-1 opacity-70">{t.n}</span>}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Search by file or folder name" placeholder="Search file or folder name" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="max-w-xs" />
        <Button size="sm" variant="outline" disabled={!onPage.length} onClick={() => setPicked(picked.size === onPage.length ? new Set() : new Set(onPage.map((i) => i.id)))}>{picked.size && picked.size === onPage.length ? "Clear selection" : "Select page"}</Button>
        <Button size="sm" variant="outline" disabled={busy || !count((c) => c.status === "matched")} onClick={() => window.confirm("Approve every image with status Matched?") && act({ action: "approveMatched" })}>Approve all matched</Button>
      </div>
      {ids.length > 0 && (
        <div className="sticky top-2 z-10 flex flex-wrap items-center gap-2 rounded-xl border border-navy/20 bg-sky-50 p-3 shadow-pop">
          <span className="text-sm font-semibold text-navy">{ids.length} selected</span>
          <Button size="sm" disabled={busy} onClick={() => act({ action: "approve", ids })}><Check size={14} aria-hidden />Approve</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act({ action: "reject", ids })}><X size={14} aria-hidden />Reject</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setChoosing(ids)}>Change product</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => window.confirm("Create hidden draft products (no price, no stock) from the names of the selected unmatched images?") && act({ action: "createDrafts", ids })}>Create draft products</Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => act({ action: "reset", ids })}><RotateCcw size={14} aria-hidden />Back to review</Button>
        </div>
      )}
      {choosing && <ProductPicker onPick={(productId) => act({ action: "assign", ids: choosing, productId })} onClose={() => setChoosing(null)} />}
      {note && <Alert kind="success">{note}</Alert>}
      {error && <Alert kind="error">{error}</Alert>}
      {!data && !error && <p role="status" className="text-sm text-muted-foreground">Loading images…</p>}
      {data && !onPage.length && <p className="rounded-xl border border-dashed border-border bg-white p-8 text-center text-sm text-muted-foreground">{data.batch.total_files ? "No images match this filter." : "No files yet. Select a folder to start the scan."}</p>}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {onPage.map((it) => {
          const src = it.thumb ?? productImageUrl(it.storage_path);
          const open = !["imported", "uploading", "pending", "processing"].includes(it.status);
          return (
            <li key={it.id} data-testid="import-item" className={`rounded-xl border bg-white p-3 text-sm shadow-card ${picked.has(it.id) ? "border-navy ring-2 ring-sky/50" : "border-border"}`}>
              <label className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={picked.has(it.id)} onChange={() => setPicked((s) => { const n = new Set(s); if (!n.delete(it.id)) n.add(it.id); return n; })} />
                <span className="truncate font-medium text-navy" title={it.rel_path}>{it.filename}</span>
              </label>
              <div className="my-2 grid h-36 place-items-center overflow-hidden rounded-lg bg-muted">
                {src ? <img src={src} alt={`Preview of ${it.filename}`} loading="lazy" className="max-h-36 w-auto object-contain" /> : <span className="text-muted-foreground">No preview</span>}
              </div>
              <div className="flex flex-wrap gap-1 text-xs font-semibold">
                <span className={`rounded-full px-2 py-0.5 ${tone[it.status]}`}>{STATUS_LABEL[it.status]}</span>
                {it.duplicate_kind && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-warning">{it.duplicate_kind === "exact" ? `Exact duplicate · group ${it.duplicate_group}` : it.duplicate_kind === "visual" ? `Looks similar · group ${it.duplicate_group}` : "Already on this product"}</span>}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{it.width ? `${it.width}×${it.height} · ` : ""}{(it.size_bytes / 1024).toFixed(0)} KB</p>
              {it.error && <p className="mt-1 text-xs font-medium text-danger">{it.error}</p>}
              {it.products ? (
                <p className="mt-2"><span className="font-semibold">{it.products.name_en}</span><br /><span className="text-xs text-muted-foreground">{it.products.sku} · {Math.round(it.confidence * 100)}% · {it.match_reason}</span></p>
              ) : it.status === "needs_review" && <p className="mt-2 text-xs text-muted-foreground">{it.match_reason}</p>}
              {open && it.suggestions.filter((s) => s.productId !== it.product_id).slice(0, 3).map((s) => (
                <button key={s.productId} type="button" disabled={busy} onClick={() => act({ action: "assign", ids: [it.id], productId: s.productId })}
                  className="mt-1 block w-full rounded-lg border border-border px-2 py-1 text-start text-xs hover:bg-sky-50">
                  Use <b>{s.name}</b> · {Math.round(s.confidence * 100)}% · {s.reason}
                </button>
              ))}
              {open && it.sha256 && (
                <>
                  <div className="mt-2 flex items-center gap-2 text-xs">
                    <label className="flex items-center gap-1">Order<input type="number" min={0} max={999} defaultValue={it.sort_order} key={it.sort_order} className="h-8 w-16 rounded border border-border px-2"
                      onBlur={(e) => Number(e.target.value) !== it.sort_order && act({ action: "edit", id: it.id, sortOrder: Number(e.target.value), makePrimary: it.make_primary })} /></label>
                    <label className="flex items-center gap-1"><input type="checkbox" checked={it.make_primary} onChange={(e) => act({ action: "edit", id: it.id, sortOrder: it.sort_order, makePrimary: e.target.checked })} />Primary image</label>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Button size="sm" disabled={busy || !it.product_id || it.status === "approved"} onClick={() => act({ action: "approve", ids: [it.id] })}>Approve</Button>
                    <Button size="sm" variant="outline" disabled={busy || it.status === "rejected"} onClick={() => act({ action: "reject", ids: [it.id] })}>Reject</Button>
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => setChoosing([it.id])}>Change</Button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pages" className="flex items-center justify-center gap-3 text-sm">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => { setPage(page - 1); setPicked(new Set()); }}>Previous</Button>
          <span>Page {page} of {pages}</span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => { setPage(page + 1); setPicked(new Set()); }}>Next</Button>
        </nav>
      )}
    </section>
  );
}

function ProductPicker({ onPick, onClose }: { onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState<{ id: string; sku: string; name_en: string }[]>([]);
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => api<{ products: typeof list }>(`/api/admin/import/products?q=${encodeURIComponent(q)}`).then((r) => live && setList(r.products)).catch(() => {}), 200);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  return (
    <div role="dialog" aria-modal="true" aria-label="Choose product" className="fixed inset-0 z-50 grid place-items-center bg-navy/40 p-4" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <div className="w-full max-w-lg rounded-xl bg-white p-5 shadow-pop">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-bold text-navy">Choose product</h2><Button size="sm" variant="ghost" onClick={onClose}>Close</Button></div>
        <Input autoFocus aria-label="Search products" placeholder="Name or SKU" value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="mt-3 max-h-80 overflow-y-auto">
          {list.map((p) => <li key={p.id}><button type="button" onClick={() => onPick(p.id)} className="w-full rounded-lg px-3 py-2 text-start text-sm hover:bg-sky-50"><b>{p.name_en}</b><br /><span className="text-xs text-muted-foreground">{p.sku}</span></button></li>)}
          {!list.length && <li className="p-3 text-sm text-muted-foreground">No products found.</li>}
        </ul>
      </div>
    </div>
  );
}
