import { z } from "zod";
import { audit } from "@/lib/security";
import { configSchema } from "@/lib/import/config";
import { groupDuplicates, type HashRow } from "@/lib/import/hash";
import { adminApi, ApiError, fetchAll, must, uuid } from "@/lib/import/server";

export const maxDuration = 60;

/** Runs after a scan: groups duplicates, then applies the optional auto-approval rule. */
export function POST(req: Request, ctx: RouteContext<"/api/admin/import/batches/[id]/analyze">) {
  return adminApi(req, z.object({}), async ({ db, adminId }) => {
    const batch = uuid.parse((await ctx.params).id);
    const head = must(await db.from("import_batches").select("config").eq("id", batch).maybeSingle());
    if (!head) throw new ApiError("Batch not found", 404);
    const cfg = configSchema.parse(head.config);
    type Row = HashRow & { status: string; product_id: string | null; duplicate_kind: string | null };
    const rows = await fetchAll<Row>((a, b) => db.from("import_items").select("id,sha256,phash,status,product_id,duplicate_kind").eq("batch_id", batch).not("sha256", "is", null).order("group_key").order("sort_order").order("rel_path").range(a, b));
    const groups = groupDuplicates(rows, cfg.visualDistance);

    const updates = new Map<string, string[]>();
    const firstSha = new Set<string>();
    const flagged = new Set<string>();
    // Matched files are considered first, so a well-named original outranks "copy of …".
    for (const r of [...rows].sort((a, b) => Number(!a.product_id) - Number(!b.product_id))) {
      const g = groups.get(r.id);
      if (r.duplicate_kind === "existing") continue;
      const key = JSON.stringify([g?.kind ?? null, g?.group ?? null]);
      updates.set(key, [...(updates.get(key) ?? []), r.id]);
      if (!g) continue;
      const members = rows.filter((x) => groups.get(x.id)?.group === g.group);
      const isCopy = r.sha256 !== null && firstSha.has(r.sha256);
      if (r.sha256) firstSha.add(r.sha256);
      // Review: extra exact copies, and look-alikes that point at different products.
      if (isCopy || new Set(members.map((m) => m.product_id).filter(Boolean)).size > 1) flagged.add(r.id);
    }
    for (const [key, ids] of updates) {
      const [kind, group] = JSON.parse(key);
      for (let i = 0; i < ids.length; i += 200) must(await db.from("import_items").update({ duplicate_kind: kind, duplicate_group: group }).in("id", ids.slice(i, i + 200)));
    }
    const flaggedIds = [...flagged];
    for (let i = 0; i < flaggedIds.length; i += 200) must(await db.from("import_items").update({ status: "needs_review" }).in("id", flaggedIds.slice(i, i + 200)).eq("status", "matched"));

    let autoApproved = 0;
    if (cfg.autoApprove) {
      const res = must(await db.from("import_items").update({ status: "approved", approved_at: new Date().toISOString() }).eq("batch_id", batch).eq("status", "matched").gte("confidence", cfg.minAutoConfidence).not("match_reason", "in", '("Chosen by admin","New draft product")').select("id"));
      autoApproved = res?.length ?? 0;
    }
    must(await db.from("import_batches").update({ status: "review" }).eq("id", batch));
    await audit(adminId, "import.analyze", "import_batch", batch, { duplicates: groups.size, autoApproved });
    return { duplicates: groups.size, autoApproved };
  });
}
