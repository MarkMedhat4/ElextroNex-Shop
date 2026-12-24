import { jaccard, parsePath, skuFor } from "./names";
import { hamming } from "./hash";
import type { Suggestion } from "./config";

export interface MatchProduct { id: string; sku: string; name_en: string; name_ar: string }
export interface ExistingImage { product_id: string; phash: string | null }

/** Unicode-aware, so Arabic names are compared as text instead of collapsing to "". */
export const normName = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[®™©]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function describeFile(relPath: string) {
  const parsed = parsePath(relPath);
  const parts = relPath.split(/[\\/]/);
  const base = parts[parts.length - 1].replace(/\.[^.]+$/, "");
  // A trailing "_02", " (2)" or "-2" is a gallery position, not part of the product name.
  const idx = /(?:_|\s*\()(\d{1,2})\)?$/.exec(base);
  const nameHint = (parsed.nameHint ?? base.replace(/(?:_\d{1,2}|\s*\(\d{1,2}\))$/, "")).replace(/_/g, " ").trim();
  const order = parsed.kind === "main" ? 0 : parsed.kind === "gallery" ? parsed.order : idx ? Number(idx[1]) : 0;
  const groupKey = normName(nameHint) || (parsed.productNo != null ? `#${parsed.productNo}` : normName(relPath));
  return { nameHint, groupKey, productNo: parsed.productNo, sortOrder: Math.min(order, 999), kind: parsed.kind };
}

export function buildIndex(products: MatchProduct[]) {
  const byId = new Map(products.map((p) => [p.id.toLowerCase(), p]));
  const bySku = new Map(products.map((p) => [p.sku.toLowerCase(), p]));
  const byName = new Map<string, MatchProduct[]>();
  for (const p of products) {
    for (const n of new Set([normName(p.name_en), normName(p.name_ar)])) {
      if (n) byName.set(n, [...(byName.get(n) ?? []), p]);
    }
  }
  return { products, byId, bySku, byName };
}
export type ProductIndex = ReturnType<typeof buildIndex>;

const sug = (p: MatchProduct, confidence: number, reason: string): Suggestion => ({ productId: p.id, sku: p.sku, name: p.name_en, confidence: Math.round(confidence * 1000) / 1000, reason });

/** SKU must appear as a whole token: ENX-EC-001 must not match ENX-EC-0011. */
function skuHits(text: string, index: ProductIndex) {
  const hay = text.toLowerCase().replace(/_/g, "-");
  return index.products.filter((p) => {
    const sku = p.sku.toLowerCase().replace(/_/g, "-");
    if (sku.length < 4) return false;
    for (let i = hay.indexOf(sku); i >= 0; i = hay.indexOf(sku, i + 1)) {
      if (!/[a-z0-9]/.test(hay[i - 1] ?? "") && !/[a-z0-9]/.test(hay[i + sku.length] ?? "")) return true;
    }
    return false;
  });
}

export interface MatchOutcome { productId: string | null; confidence: number; reason: string | null; deterministic: boolean; suggestions: Suggestion[] }

export function matchFile(relPath: string, index: ProductIndex, phash?: string | null, existing: ExistingImage[] = [], visualDistance = 5): MatchOutcome {
  const d = describeFile(relPath);
  const strong = new Map<string, Suggestion>();
  const weak = new Map<string, Suggestion>();
  const addStrong = (p: MatchProduct, c: number, r: string) => { if ((strong.get(p.id)?.confidence ?? 0) < c) strong.set(p.id, sug(p, c, r)); };
  const addWeak = (p: MatchProduct, c: number, r: string) => { if ((weak.get(p.id)?.confidence ?? 0) < c) weak.set(p.id, sug(p, c, r)); };

  for (const m of relPath.matchAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi)) {
    const p = index.byId.get(m[0].toLowerCase());
    if (p) addStrong(p, 1, "Product ID in file path");
  }
  for (const p of skuHits(relPath, index)) addStrong(p, 0.99, "SKU in file path");

  // Product numbers differ between source folders, so a number only counts when the name agrees.
  if (d.productNo != null) {
    const p = index.bySku.get(skuFor(d.productNo).toLowerCase());
    if (p) (jaccard(d.nameHint, p.name_en) >= 0.6 ? addStrong : addWeak)(p, jaccard(d.nameHint, p.name_en) >= 0.6 ? 0.97 : 0.4, "Product number");
  }
  const named = index.byName.get(normName(d.nameHint)) ?? [];
  if (named.length === 1) addStrong(named[0], 0.95, "Exact product name");
  else named.forEach((p) => addWeak(p, 0.5, "Several products share this name"));

  if (!strong.size) {
    for (const p of index.products) {
      const s = jaccard(d.nameHint, p.name_en);
      if (s >= 0.4) addWeak(p, s * 0.85, "Similar name");
    }
  }
  if (phash) {
    for (const img of existing) {
      if (!img.phash || hamming(phash, img.phash) > visualDistance) continue;
      const p = index.byId.get(img.product_id.toLowerCase());
      if (p) addWeak(p, 0.6, "Looks like an existing image");
    }
  }

  const suggestions = [...strong.values(), ...[...weak.values()].filter((w) => !strong.has(w.productId))]
    .sort((a, b) => b.confidence - a.confidence).slice(0, 4);
  if (strong.size === 1) {
    const [s] = strong.values();
    return { productId: s.productId, confidence: s.confidence, reason: s.reason, deterministic: true, suggestions };
  }
  if (strong.size > 1) return { productId: null, confidence: 0, reason: "Conflicting matches", deterministic: false, suggestions };
  const top = suggestions[0];
  // Two equally likely products: leave the choice to the admin.
  const clear = top && top.confidence >= 0.6 && named.length < 2 && top.confidence > (suggestions[1]?.confidence ?? 0);
  return { productId: clear ? top.productId : null, confidence: top?.confidence ?? 0, reason: top?.reason ?? "No matching product", deterministic: false, suggestions };
}
