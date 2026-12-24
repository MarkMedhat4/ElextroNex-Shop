import { z } from "zod";
import { audit } from "@/lib/security";
import { ALLOWED_EXT, configSchema, STATUSES } from "@/lib/import/config";
import { buildIndex, describeFile, matchFile } from "@/lib/import/match";
import { categorize, skuFor, slugFor, slugify } from "@/lib/import/names";
import { adminApi, allProducts, ApiError, fetchAll, hashedImages, must, uuid, type Db } from "@/lib/import/server";

const COLUMNS = "id,rel_path,filename,size_bytes,mime,width,height,sha256,thumb,status,error,group_key,name_hint,sort_order,make_primary,product_id,confidence,match_reason,suggestions,duplicate_kind,duplicate_group,storage_path,approved_at,products(sku,name_en)";
const FILTERS = [...STATUSES, "all", "duplicates", "unmatched"] as const;

export function GET(req: Request, ctx: RouteContext<"/api/admin/import/batches/[id]/items">) {
  return adminApi(req, null, async ({ db }) => {
    const batch = uuid.parse((await ctx.params).id);
    const u = new URL(req.url);
    // Compact listing used to resume a scan and to upload: no thumbnails.
    if (u.searchParams.get("view") === "files") {
      return { files: await fetchAll((a, b) => db.from("import_items").select("id,rel_path,size_bytes,sha256,status,approved_at,product_id,sort_order").eq("batch_id", batch).order("group_key").order("sort_order").order("rel_path").range(a, b)) };
    }
    const filter = z.enum(FILTERS).catch("all").parse(u.searchParams.get("filter"));
    const page = z.coerce.number().int().min(1).catch(1).parse(u.searchParams.get("page"));
    const q = (u.searchParams.get("q") ?? "").slice(0, 80).replace(/[,()%*\\"]/g, " ").trim();
    const size = 48;
    let query = db.from("import_items").select(COLUMNS, { count: "exact" }).eq("batch_id", batch);
    if (filter === "duplicates") query = query.not("duplicate_kind", "is", null).order("duplicate_group");
    else if (filter === "unmatched") query = query.is("product_id", null).in("status", ["needs_review"]);
    else if (filter !== "all") query = query.eq("status", filter);
    if (q) query = query.ilike("rel_path", `%${q}%`);
    const res = await query.order("group_key").order("sort_order").order("rel_path").range((page - 1) * size, page * size - 1);
    const items = must(res) ?? [];
    const counts = must(await db.rpc("import_batch_counts", { p_batch: batch })) ?? [];
    const head = must(await db.from("import_batches").select("id,name,status,total_files,config,created_at,completed_at").eq("id", batch).maybeSingle());
    if (!head) throw new ApiError("Batch not found", 404);
    return { batch: head, items, total: res.count ?? 0, page, pageSize: size, counts };
  });
}

const file = z.object({ rel_path: z.string().min(1).max(600), size_bytes: z.number().int().min(0) });
const analysed = file.extend({
  error: z.string().max(300).nullable(),
  mime: z.enum(["image/jpeg", "image/png", "image/webp"]).nullable(),
  width: z.number().int().positive().nullable(), height: z.number().int().positive().nullable(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/).nullable(), phash: z.string().regex(/^[0-9a-f]{16}$/).nullable(),
  thumb: z.string().max(60000).regex(/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/).nullable(),
});
const ids = z.array(z.uuid()).min(1).max(500);
const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("register"), files: z.array(file).min(1).max(500) }),
  z.object({ action: z.literal("claim"), paths: z.array(z.string().max(600)).min(1).max(100) }),
  z.object({ action: z.literal("analysed"), items: z.array(analysed).min(1).max(100) }),
  z.object({ action: z.enum(["approve", "reject", "reset", "createDrafts"]), ids }),
  z.object({ action: z.literal("approveMatched") }),
  z.object({ action: z.literal("assign"), ids, productId: z.uuid() }),
  z.object({ action: z.literal("edit"), id: z.uuid(), sortOrder: z.number().int().min(0).max(999), makePrimary: z.boolean() }),
]);

const OPEN = ["matched", "needs_review", "approved", "rejected", "failed"];
const baseName = (p: string) => p.split(/[\\/]/).pop()!;
const extOf = (p: string) => (/\.([^./\\]+)$/.exec(p)?.[1] ?? "").toLowerCase().slice(0, 10);

export function POST(req: Request, ctx: RouteContext<"/api/admin/import/batches/[id]/items">) {
  return adminApi(req, body, async ({ db, adminId, body }) => {
    const batch = uuid.parse((await ctx.params).id);
    const head = must(await db.from("import_batches").select("config").eq("id", batch).maybeSingle());
    if (!head) throw new ApiError("Batch not found", 404);
    const cfg = configSchema.parse(head.config);
    const items = () => db.from("import_items");

    switch (body.action) {
      case "register": {
        const rows = body.files.map((f) => {
          const d = describeFile(f.rel_path);
          return { batch_id: batch, rel_path: f.rel_path, filename: baseName(f.rel_path), ext: extOf(f.rel_path), size_bytes: f.size_bytes, group_key: d.groupKey, name_hint: d.nameHint, product_no: d.productNo, sort_order: d.sortOrder };
        });
        must(await items().upsert(rows, { onConflict: "batch_id,rel_path", ignoreDuplicates: true }));
        const n = (await items().select("id", { count: "exact", head: true }).eq("batch_id", batch)).count ?? 0;
        must(await db.from("import_batches").update({ total_files: n, status: "scanning", completed_at: null }).eq("id", batch));
        return { total: n };
      }
      case "claim":
        must(await items().update({ status: "processing" }).eq("batch_id", batch).in("rel_path", body.paths).in("status", ["pending", "failed"]).is("approved_at", null));
        return;
      case "analysed": {
        const [products, existing] = await Promise.all([allProducts(db), hashedImages(db)]);
        const index = buildIndex(products);
        const rows = must(await items().select("id,rel_path,status,approved_at").eq("batch_id", batch).in("rel_path", body.items.map((i) => i.rel_path))) ?? [];
        const current = new Map(rows.map((r) => [r.rel_path, r]));
        for (const f of body.items) {
          const row = current.get(f.rel_path);
          // Never overwrite a decision the admin already made.
          if (!row || !["pending", "processing", "failed"].includes(row.status) || row.approved_at) continue;
          const unsupported = !(ALLOWED_EXT as readonly string[]).includes(extOf(f.rel_path)) ? "Unsupported file type" : null;
          const error = unsupported ?? f.error ?? (f.sha256 && f.mime ? null : "Unreadable image");
          if (error) { must(await items().update({ status: "failed", error, size_bytes: f.size_bytes }).eq("id", row.id)); continue; }
          const m = matchFile(f.rel_path, index, f.phash, existing, cfg.visualDistance);
          const already = existing.some((e) => e.sha256 === f.sha256 && e.product_id === m.productId);
          const sure = m.deterministic && m.confidence >= cfg.minAutoConfidence && !already;
          // Auto-approval happens after duplicate analysis, never here.
          must(await items().update({
            status: sure ? "matched" : "needs_review", error: null, size_bytes: f.size_bytes, mime: f.mime, width: f.width, height: f.height,
            sha256: f.sha256, phash: f.phash, thumb: f.thumb, product_id: m.productId, confidence: m.confidence, match_reason: m.reason,
            suggestions: m.suggestions, duplicate_kind: already ? "existing" : null,
          }).eq("id", row.id));
        }
        return;
      }
      case "approve": {
        const res = must(await items().update({ status: "approved", approved_at: new Date().toISOString(), error: null }).eq("batch_id", batch).in("id", body.ids).in("status", ["matched", "needs_review", "rejected"]).not("product_id", "is", null).not("sha256", "is", null).select("id"));
        await audit(adminId, "import.approve", "import_batch", batch, { count: res?.length ?? 0 });
        return { changed: res?.length ?? 0 };
      }
      case "approveMatched": {
        // Deterministic matches only; anything flagged as a duplicate has status needs_review.
        const res = must(await items().update({ status: "approved", approved_at: new Date().toISOString() }).eq("batch_id", batch).eq("status", "matched").not("product_id", "is", null).select("id"));
        await audit(adminId, "import.approve_matched", "import_batch", batch, { count: res?.length ?? 0 });
        return { changed: res?.length ?? 0 };
      }
      case "reject": {
        const res = must(await items().update({ status: "rejected", approved_at: null }).eq("batch_id", batch).in("id", body.ids).in("status", OPEN).select("id"));
        await audit(adminId, "import.reject", "import_batch", batch, { count: res?.length ?? 0 });
        return { changed: res?.length ?? 0 };
      }
      case "reset": {
        const res = must(await items().update({ status: "needs_review", approved_at: null }).eq("batch_id", batch).in("id", body.ids).in("status", ["matched", "approved", "rejected"]).select("id"));
        return { changed: res?.length ?? 0 };
      }
      case "assign": {
        const p = must(await db.from("products").select("id").eq("id", body.productId).maybeSingle());
        if (!p) throw new ApiError("Product not found", 404);
        const res = must(await items().update({ product_id: p.id, confidence: 1, match_reason: "Chosen by admin", status: "matched", approved_at: null }).eq("batch_id", batch).in("id", body.ids).in("status", OPEN).not("sha256", "is", null).select("id"));
        await audit(adminId, "import.assign", "product", p.id, { count: res?.length ?? 0, batch });
        return { changed: res?.length ?? 0 };
      }
      case "edit":
        must(await items().update({ sort_order: body.sortOrder, make_primary: body.makePrimary }).eq("batch_id", batch).eq("id", body.id).neq("status", "imported"));
        return;
      case "createDrafts":
        return createDrafts(db, adminId, batch, body.ids);
    }
  });
}

/** Explicit admin action: one DRAFT product (no price, no stock, hidden) per selected name group. */
async function createDrafts(db: Db, adminId: string, batch: string, selected: string[]) {
  const picked = must(await db.from("import_items").select("group_key").eq("batch_id", batch).in("id", selected).is("product_id", null).eq("status", "needs_review")) ?? [];
  const groups = [...new Set(picked.map((r) => r.group_key))].slice(0, 100);
  const cats = must(await db.from("categories").select("id,slug")) ?? [];
  let created = 0, attached = 0;
  for (const key of groups) {
    const members = must(await db.from("import_items").select("id,name_hint,product_no").eq("batch_id", batch).eq("group_key", key).is("product_id", null).eq("status", "needs_review").order("sort_order")) ?? [];
    if (!members.length) continue;
    const name = members[0].name_hint.slice(0, 200) || "Unnamed product";
    const no = members.find((m) => m.product_no != null)?.product_no ?? null;
    // Reuse a draft that already has exactly this name (retry-safe).
    let product = (must(await db.from("products").select("id").eq("name_en", name).eq("status", "draft").limit(1)) ?? [])[0];
    const suffix = members[0].id.slice(0, 6);
    for (let attempt = 0; !product && attempt < 2; attempt++) {
      const sku = no != null && attempt === 0 ? skuFor(no) : `ENX-IMG-${suffix.toUpperCase()}`;
      const slug = attempt === 0 && no != null ? slugFor(name, no) : `${slugify(name) || "product"}-${suffix}`;
      const res = await db.from("products").insert({ sku, slug, name_en: name, name_ar: "", status: "draft", price_cents: null, needs_review: true, track_inventory: false, category_id: cats.find((c) => c.slug === categorize(name))?.id ?? null }).select("id").single();
      if (res.data) { product = res.data; created++; }
      else if (res.error && res.error.code !== "23505") throw new Error(res.error.message);
    }
    if (!product) continue;
    const done = must(await db.from("import_items").update({ product_id: product.id, confidence: 1, match_reason: "New draft product", status: "matched" }).in("id", members.map((m) => m.id)).select("id"));
    attached += done?.length ?? 0;
  }
  await audit(adminId, "import.create_drafts", "import_batch", batch, { created, attached });
  return { changed: attached, created };
}
