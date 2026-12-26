import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import defaults from "./default-services.json";
import { SERVICE_STATUSES, type Service, type StatusLabel } from "./types";

const fallback: Service[] = (defaults as Omit<Service, "id">[]).map((s) => ({ ...s, id: null }));

/**
 * Services from the database. Before migration 0008 is applied the built-in list is shown
 * (id = null) so the pages still work; online requests are then disabled.
 */
export async function getServices(): Promise<Service[]> {
  if (!isSupabaseConfigured()) return fallback;
  // Outside the try: cookies() must be able to mark the page as dynamic.
  const sb = await createClient();
  try {
    const { data, error } = await sb.from("services").select("*").eq("is_active", true).order("sort_order");
    return error || !data ? fallback : (data as Service[]);
  } catch {
    return fallback;
  }
}

export async function getService(slug: string) {
  return (await getServices()).find((s) => s.slug === slug) ?? null;
}

export async function getStatuses(): Promise<readonly StatusLabel[]> {
  // Outside the try: cookies() must be able to mark the page as dynamic.
  const sb = await createClient();
  try {
    const { data } = await sb.from("service_statuses").select("code,label_en,label_ar").order("sort_order");
    return data?.length ? (data as StatusLabel[]) : SERVICE_STATUSES;
  } catch {
    return SERVICE_STATUSES;
  }
}
