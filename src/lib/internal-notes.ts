import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";

type Db = ReturnType<typeof createAdminClient>;
export type NoteEntity = "orders" | "buy_requests" | "sell_requests" | "service_requests";

/** Staff-only notes. Kept out of customer-readable tables (migration 0006). */
export async function getNotes(db: Db, entity: NoteEntity, ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { data } = await db.from("internal_notes").select("entity_id,note").eq("entity", entity).in("entity_id", ids);
  return new Map((data ?? []).map((n) => [n.entity_id as string, n.note as string]));
}

export async function saveNote(db: Db, entity: NoteEntity, id: string, note: string) {
  const res = note
    ? await db.from("internal_notes").upsert({ entity, entity_id: id, note, updated_at: new Date().toISOString() })
    : await db.from("internal_notes").delete().eq("entity", entity).eq("entity_id", id);
  // Before migration 0006 the V1 column is the only place to keep the note.
  if (res.error && entity !== "service_requests") await db.from(entity).update({ admin_notes: note || null }).eq("id", id);
}
