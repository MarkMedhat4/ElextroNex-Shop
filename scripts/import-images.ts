/**
 * ElectroNex bulk image importer.
 *
 *   npx tsx scripts/import-images.ts --dir ./images [--dry-run] [--limit N] [--concurrency 4]
 *                                    [--resume] [--retry-failed] [--manifest data/downloaded_images.csv]
 *
 * - Originals are never modified or deleted; bytes are uploaded as-is.
 * - Prices are NEVER invented. New products are created as DRAFT, no price, needs_review=true.
 * - Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from the environment (not needed with --dry-run).
 * - Output: import-logs/<timestamp>/{import.jsonl,failed.csv,review.csv,duplicates.csv,summary.json,state.json,proposed-prices-template.csv}
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { MIME, categorize, matchExisting, nameNeedsReview, scanDir, sha256File, skuFor, slugFor, type CatalogRow, type ScannedFile } from "./lib/import-core";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(`--${n}`);
const opt = (n: string, d?: string) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };

const dir = opt("dir");
const dry = flag("dry-run");
const limit = Number(opt("limit", "0")) || 0;
const concurrency = Math.max(1, Number(opt("concurrency", "4")));
const resume = flag("resume") || flag("retry-failed");
const logRoot = opt("logs", "import-logs")!;

if (!dir || !fs.existsSync(dir)) { console.error("Usage: tsx scripts/import-images.ts --dir <folder> [--dry-run]"); process.exit(1); }

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const prevRuns = fs.existsSync(logRoot) ? fs.readdirSync(logRoot).sort() : [];
const outDir = path.join(logRoot, resume && prevRuns.length ? prevRuns[prevRuns.length - 1] : stamp);
fs.mkdirSync(outDir, { recursive: true });
const statePath = path.join(outDir, "state.json");
const state: { done: Record<string, string>; failed: Record<string, string> } =
  resume && fs.existsSync(statePath) ? JSON.parse(fs.readFileSync(statePath, "utf8")) : { done: {}, failed: {} };
const log = (o: object) => fs.appendFileSync(path.join(outDir, "import.jsonl"), JSON.stringify({ t: new Date().toISOString(), ...o }) + "\n");

async function main() {
  let files = scanDir(dir!);
  if (limit) files = files.slice(0, limit);
  console.log(`Scanned ${files.length} image files in ${dir}${dry ? " (dry run)" : ""}`);

  const sb = dry ? null : createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
  if (!dry && (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY)) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or use --dry-run).");

  let existing: CatalogRow[] = [];
  const catIds = new Map<string, string>();
  const productIds = new Map<string, string>(); // sku -> id
  if (sb) {
    const { data: ps } = await sb.from("products").select("id,sku,slug,name_en");
    existing = (ps ?? []) as (CatalogRow & { id: string })[];
    (ps ?? []).forEach((p) => productIds.set(p.sku, p.id));
    const { data: cs } = await sb.from("categories").select("id,slug");
    (cs ?? []).forEach((c) => catIds.set(c.slug, c.id));
  } else {
    const cat = path.join(__dirname, "..", "data", "approved-catalog.json");
    if (fs.existsSync(cat)) existing = (JSON.parse(fs.readFileSync(cat, "utf8")).products ?? []).map((p: CatalogRow) => ({ sku: p.sku, slug: p.slug, name_en: p.name_en }));
  }

  // Group by product number
  const groups = new Map<string, ScannedFile[]>();
  const unknown: ScannedFile[] = [];
  for (const f of files) {
    if (f.productNo == null) { unknown.push(f); continue; }
    const k = String(f.productNo);
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }

  const failed: string[][] = [["file", "error"]];
  const review: string[][] = [["product_no", "name", "reason", "suggested_sku"]];
  const dupes: string[][] = [["file", "sha256", "duplicate_of"]];
  const prices: string[][] = [["sku", "name_en", "price_egp (fill in)", "stock_quantity (optional)"]];
  const seenHash = new Map<string, string>();
  const stats = { products_created: 0, products_matched: 0, images_uploaded: 0, duplicates: 0, failed: 0, skipped_resume: 0, review: 0, unknown_files: unknown.length };
  for (const u of unknown) { failed.push([u.rel, "unrecognised file name pattern"]); stats.failed++; log({ file: u.rel, status: "unrecognised" }); }

  const entries = [...groups.entries()];
  let n = 0;
  const processGroup = async ([no, list]: [string, ScannedFile[]]) => {
    const productNo = Number(no);
    const name = list.find((f) => f.nameHint)?.nameHint?.replace(/_/g, " ") ?? `Product ${productNo}`;
    const match = matchExisting(name, existing);
    const sku = match.kind === "exact" || match.kind === "possible" ? match.sku! : skuFor(productNo);
    const cat = categorize(name);
    const reasons: string[] = [];
    if (match.kind === "possible") reasons.push(`possible match to ${match.sku} (${match.score.toFixed(2)}) - verify`);
    if (match.kind === "none" && !cat) reasons.push("category not detected");
    if (nameNeedsReview(name)) reasons.push("name unclear");
    if (match.kind === "none") prices.push([sku, name, "", ""]);
    let productId = productIds.get(sku);
    try {
      if (sb && !productId) {
        const { data, error } = await sb.from("products").insert({ sku, slug: slugFor(name, productNo), name_en: name, name_ar: "", status: "draft", price_cents: null, category_id: cat ? catIds.get(cat) ?? null : null, needs_review: true, track_inventory: false }).select("id").single();
        if (error) throw error;
        productId = data.id; productIds.set(sku, productId!);
      }
      if (match.kind === "none") stats.products_created++; else stats.products_matched++;
      log({ productNo, sku, name, match: match.kind, category: cat });
    } catch (e) {
      for (const f of list) { failed.push([f.rel, `product create: ${(e as Error).message}`]); stats.failed++; }
      return;
    }
    if (reasons.length || match.kind === "possible") { review.push([no, name, reasons.join("; "), sku]); stats.review++; }

    const sorted = [...list].sort((a, b) => (a.kind === "main" ? -1 : 0) - (b.kind === "main" ? -1 : 0) || a.order - b.order);
    let order = 0;
    for (const f of sorted) {
      if (state.done[f.rel]) { stats.skipped_resume++; continue; }
      try {
        const sha = sha256File(f.abs);
        const dup = seenHash.get(sha);
        if (dup) { dupes.push([f.rel, sha, dup]); stats.duplicates++; log({ file: f.rel, status: "duplicate", of: dup }); state.done[f.rel] = "duplicate"; continue; }
        seenHash.set(sha, f.rel);
        const storagePath = `products/${productId ?? sku}/${String(order).padStart(2, "0")}-${sha.slice(0, 10)}${f.ext}`;
        if (sb && productId) {
          const bytes = fs.readFileSync(f.abs);
          const up = await sb.storage.from("product-images").upload(storagePath, bytes, { contentType: MIME[f.ext], upsert: true });
          if (up.error) throw up.error;
          const ins = await sb.from("product_images").upsert({ product_id: productId, storage_path: storagePath, sort_order: order, source_file: f.rel, sha256: sha }, { onConflict: "product_id,storage_path" });
          if (ins.error) throw ins.error;
          if (order === 0) await sb.from("products").update({ main_image_path: storagePath }).eq("id", productId).is("main_image_path", null);
        }
        order++; stats.images_uploaded++; state.done[f.rel] = storagePath;
        delete state.failed[f.rel];
        log({ file: f.rel, status: dry ? "dry-run" : "uploaded", storagePath });
      } catch (e) {
        const msg = (e as Error).message ?? String(e);
        failed.push([f.rel, msg]); state.failed[f.rel] = msg; stats.failed++; log({ file: f.rel, status: "failed", error: msg });
      }
    }
    n++;
    if (n % 25 === 0 || n === entries.length) process.stdout.write(`\rProgress: ${n}/${entries.length} products`);
    fs.writeFileSync(statePath, JSON.stringify(state));
  };

  const queue = [...entries];
  await Promise.all(Array.from({ length: concurrency }, async () => { for (let e = queue.shift(); e; e = queue.shift()) await processGroup(e); }));
  console.log("");

  const w = (name: string, rows: string[][]) => fs.writeFileSync(path.join(outDir, name), rows.map((r) => r.map(csvCell).join(",")).join("\n") + "\n");
  w("failed.csv", failed); w("review.csv", review); w("duplicates.csv", dupes); w("proposed-prices-template.csv", prices);
  fs.writeFileSync(path.join(outDir, "summary.json"), JSON.stringify({ dry_run: dry, scanned: files.length, products_in_folder: groups.size, ...stats, out_dir: outDir }, null, 2));
  console.log(JSON.stringify({ ...stats, out_dir: outDir }, null, 2));
  if (stats.failed) console.log(`Failures listed in ${path.join(outDir, "failed.csv")}; re-run with --retry-failed.`);
}
main().catch((e) => { console.error(e); process.exit(1); });
