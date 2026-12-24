import { z } from "zod";

export const ALLOWED_EXT = ["jpg", "jpeg", "png", "webp"] as const;
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;
export const MAX_PIXELS = 50_000_000;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // product-images bucket limit

export const configSchema = z.object({
  chunkSize: z.number().int().min(5).max(100).default(25),
  autoApprove: z.boolean().default(false),
  minAutoConfidence: z.number().min(0.9).max(1).default(0.95),
  visualDistance: z.number().int().min(0).max(16).default(5),
  optimize: z.boolean().default(true),
  maxDimension: z.number().int().min(600).max(4000).default(1600),
  quality: z.number().min(0.5).max(0.95).default(0.82),
});
export type ImportConfig = z.infer<typeof configSchema>;

export const STATUSES = ["pending", "processing", "matched", "needs_review", "approved", "uploading", "imported", "failed", "rejected"] as const;
export type ItemStatus = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<ItemStatus, string> = {
  pending: "Pending", processing: "Processing", matched: "Matched", needs_review: "Needs review", approved: "Approved",
  uploading: "Uploading", imported: "Imported", failed: "Failed", rejected: "Rejected",
};

export interface Suggestion { productId: string; sku: string; name: string; confidence: number; reason: string }
export interface ImportItem {
  id: string; rel_path: string; filename: string; size_bytes: number; mime: string | null; width: number | null; height: number | null;
  sha256: string | null; thumb: string | null; status: ItemStatus; error: string | null; group_key: string; name_hint: string; sort_order: number;
  make_primary: boolean; product_id: string | null; confidence: number; match_reason: string | null; suggestions: Suggestion[];
  duplicate_kind: "exact" | "visual" | "existing" | null; duplicate_group: number | null; storage_path: string | null; approved_at: string | null;
  products: { sku: string; name_en: string } | null;
}
