import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

/** Text the owner can edit in Admin → Settings. Only `public.*` keys are readable by visitors (RLS). */
export const CONTENT_KEYS = [
  "public.announcement_en", "public.announcement_ar", "public.faq_en", "public.faq_ar",
  "public.privacy_en", "public.privacy_ar", "public.terms_en", "public.terms_ar",
] as const;

export async function getContent(key: (typeof CONTENT_KEYS)[number]): Promise<string> {
  if (!isSupabaseConfigured()) return "";
  // Outside the try: cookies() must be able to mark the page as dynamic.
  const sb = await createClient();
  try {
    const { data } = await sb.from("site_settings").select("value").eq("key", key).maybeSingle();
    return typeof data?.value === "string" ? data.value.trim() : "";
  } catch {
    return "";
  }
}

/** Blocks separated by a blank line; the first line of a block is its heading or question. */
export function parseBlocks(text: string): { h: string; p: string }[] {
  return text.replace(/\r/g, "").split(/\n\s*\n/).map((block) => {
    const [h, ...rest] = block.trim().split("\n");
    return { h: h?.trim() ?? "", p: rest.join("\n").trim() };
  }).filter((b) => b.h && b.p);
}
