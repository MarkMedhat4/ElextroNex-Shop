"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FolderOpen, Images, Pause, Play, Square, Upload } from "lucide-react";
import { Button, btn } from "@/components/ui/button";
import { Alert } from "@/components/ui/fields";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { configSchema, type ImportConfig } from "@/lib/import/config";
import { analyseFile, prepareUpload, sha256Hex, type Analysed } from "./analyze";
import { api, isJunk, relPathOf, whilePaused, withRetry, type Gate } from "./client";
import { Review } from "./review";

interface FileRow { id: string; rel_path: string; size_bytes: number; sha256: string | null; status: string; approved_at: string | null; product_id: string | null }
type Job = { kind: "scan" | "upload"; done: number; total: number; failed: number } | null;
const card = "rounded-xl border border-border bg-white p-5 shadow-card";

async function pool<T>(list: T[], size: number, fn: (x: T) => Promise<void>) {
  const queue = [...list];
  await Promise.all(Array.from({ length: size }, async () => { for (let x = queue.shift(); x !== undefined; x = queue.shift()) await fn(x); }));
}

export function Workspace({ batchId, config }: { batchId: string; config: unknown }) {
  const cfg: ImportConfig = configSchema.parse(config);
  const base = `/api/admin/import/batches/${batchId}`;
  const files = useRef(new Map<string, File>());
  const gate = useRef<Gate>({ paused: false, stopped: false });
  const [selected, setSelected] = useState(0);
  const [job, setJob] = useState<Job>(null);
  const [paused, setPaused] = useState(false);
  const [message, setMessage] = useState<{ kind: "info" | "error" | "success"; text: string } | null>(null);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    if (!job) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [job]);

  const listing = () => api<{ files: FileRow[] }>(`${base}/items?view=files`).then((r) => r.files);
  const start = (kind: "scan" | "upload", total: number) => { gate.current = { paused: false, stopped: false }; setPaused(false); setMessage(null); setJob({ kind, done: 0, total, failed: 0 }); };
  const tick = (ok: boolean) => setJob((j) => j && { ...j, done: j.done + 1, failed: j.failed + (ok ? 0 : 1) });

  async function scan(list: FileList) {
    const picked = new Map<string, File>();
    for (const f of list) { const p = relPathOf(f); if (!isJunk(p)) picked.set(p, f); }
    if (!picked.size) return setMessage({ kind: "error", text: "No files found in that selection." });
    files.current = picked;
    setSelected(picked.size);
    try {
      start("scan", picked.size);
      const all = [...picked.entries()].map(([rel_path, f]) => ({ rel_path, size_bytes: f.size }));
      for (let i = 0; i < all.length; i += 500) await withRetry(() => api(`${base}/items`, { action: "register", files: all.slice(i, i + 500) }));
      const known = new Map((await listing()).map((r) => [r.rel_path, r]));
      // Already analysed files are skipped, so an interrupted scan resumes where it stopped.
      const todo = [...picked.entries()].filter(([p]) => ["pending", "processing"].includes(known.get(p)?.status ?? "pending") || (known.get(p)?.status === "failed" && !known.get(p)?.approved_at));
      setJob((j) => j && { ...j, done: picked.size - todo.length });
      for (let i = 0; i < todo.length; i += cfg.chunkSize) {
        await whilePaused(gate.current);
        if (gate.current.stopped) break;
        const part = todo.slice(i, i + cfg.chunkSize);
        await withRetry(() => api(`${base}/items`, { action: "claim", paths: part.map(([p]) => p) }));
        const results: Analysed[] = [];
        await pool(part, 3, async ([p, f]) => {
          const r = await analyseFile(f, p).catch(() => ({ rel_path: p, size_bytes: f.size, error: "Could not process the file", mime: null, width: null, height: null, sha256: null, phash: null, thumb: null }));
          results.push(r); tick(!r.error);
        });
        await withRetry(() => api(`${base}/items`, { action: "analysed", items: results }));
        refresh();
      }
      if (gate.current.stopped) setMessage({ kind: "info", text: "Scan stopped. Select the same folder again to continue." });
      else {
        const r = await withRetry(() => api<{ duplicates: number; autoApproved: number }>(`${base}/analyze`, {}));
        setMessage({ kind: "success", text: `Scan finished. ${r.duplicates} images are in duplicate groups; ${r.autoApproved} were auto-approved. Nothing has been uploaded yet.` });
      }
    } catch (e) { setMessage({ kind: "error", text: `${(e as Error).message} — select the folder again to resume.` }); }
    finally { setJob(null); refresh(); }
  }

  async function upload() {
    try {
      const queue = (await listing()).filter((r) => r.approved_at && ["approved", "uploading", "failed"].includes(r.status));
      if (!queue.length) return setMessage({ kind: "info", text: "There are no approved images waiting for upload." });
      const missing = queue.filter((r) => !files.current.has(r.rel_path));
      if (missing.length === queue.length) return setMessage({ kind: "error", text: "Select the source folder first, so the approved files can be read." });
      if (!window.confirm(`Upload ${queue.length - missing.length} approved images to your live product storage?`)) return;
      start("upload", queue.length - missing.length);
      const storage = createBrowserSupabase().storage.from("product-images");
      let failures = 0;
      await pool(queue.filter((r) => files.current.has(r.rel_path)), 3, async (row) => {
        await whilePaused(gate.current);
        if (gate.current.stopped) return;
        const file = files.current.get(row.rel_path)!;
        try {
          if ((await sha256Hex(await file.arrayBuffer())) !== row.sha256) throw new Error("The file changed since it was scanned");
          const prepared = await prepareUpload(file, cfg);
          await withRetry(async () => {
            const s = await api<{ done: boolean; path?: string; token?: string }>(`${base}/upload`, { action: "sign", itemId: row.id, ext: prepared.ext });
            if (s.done) return;
            const type = prepared.ext === "jpg" ? "image/jpeg" : `image/${prepared.ext}`;
            const up = await storage.uploadToSignedUrl(s.path!, s.token!, prepared.blob, { contentType: type, cacheControl: "31536000" });
            if (up.error) throw up.error;
            await api(`${base}/upload`, { action: "confirm", itemId: row.id, ext: prepared.ext, width: prepared.width, height: prepared.height });
          });
          tick(true);
        } catch (e) {
          failures++; tick(false);
          await api(`${base}/upload`, { action: "fail", itemId: row.id, error: (e as Error).message.slice(0, 300) }).catch(() => {});
        }
      });
      await api(`${base}/upload`, { action: "finish" });
      setMessage(failures ? { kind: "error", text: `${failures} uploads failed. Press “Upload approved” to retry them.` }
        : { kind: "success", text: missing.length ? `Upload finished. ${missing.length} approved files were not in the selected folder.` : "Upload finished." });
    } catch (e) { setMessage({ kind: "error", text: (e as Error).message }); }
    finally { setJob(null); refresh(); }
  }

  const pick = (folder: boolean) => (
    <label className={btn(folder ? "primary" : "outline", "md", `cursor-pointer ${job ? "pointer-events-none opacity-50" : ""}`)}>
      {folder ? <FolderOpen size={16} aria-hidden /> : <Images size={16} aria-hidden />}{folder ? "Select folder" : "Select files"}
      <input type="file" multiple className="sr-only" accept={folder ? undefined : ".jpg,.jpeg,.png,.webp"} disabled={Boolean(job)}
        {...(folder ? { webkitdirectory: "" } : {})}
        onChange={(e) => { if (e.target.files?.length) void scan(e.target.files); e.target.value = ""; }} />
    </label>
  );

  return (
    <div className="space-y-6">
      <section className={card} aria-label="Import controls">
        <div className="flex flex-wrap items-center gap-3">
          {pick(true)}{pick(false)}
          <Button variant="accent" onClick={upload} disabled={Boolean(job)}><Upload size={16} aria-hidden />Upload approved</Button>
          <span className="text-sm text-muted-foreground">{selected ? `${selected} files selected on this computer` : "Your files stay on this computer until you approve and upload."}</span>
        </div>
        {job && (
          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span role="status">{paused ? "Paused" : job.kind === "scan" ? "Scanning" : "Uploading"}: {job.done} of {job.total}{job.failed ? ` · ${job.failed} failed` : ""}</span>
              <span className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => { gate.current.paused = !gate.current.paused; setPaused(gate.current.paused); }}>{paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />}{paused ? "Resume" : "Pause"}</Button>
                <Button size="sm" variant="ghost" onClick={() => { gate.current.stopped = true; }}><Square size={14} aria-hidden />Stop</Button>
              </span>
            </div>
            <progress className="h-2 w-full" value={job.done} max={job.total} />
          </div>
        )}
        {message && <div className="mt-4"><Alert kind={message.kind}>{message.text}</Alert></div>}
      </section>
      <Review batchId={batchId} version={version} onChange={refresh} busy={Boolean(job)} />
    </div>
  );
}
