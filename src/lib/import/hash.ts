/** Perceptual hash (DCT) and duplicate grouping. Pure functions, usable in browser and server. */
const N = 32;
const COS = Array.from({ length: 8 }, (_, u) => Array.from({ length: N }, (_, x) => Math.cos(((2 * x + 1) * u * Math.PI) / (2 * N))));

/** `gray` is a 32x32 luminance matrix in row order. Returns 64 bits as 16 hex characters. */
export function phashFromGray(gray: ArrayLike<number>): string {
  const rows: number[][] = [];
  for (let y = 0; y < N; y++) {
    rows.push(COS.map((c) => { let s = 0; for (let x = 0; x < N; x++) s += gray[y * N + x] * c[x]; return s; }));
  }
  const coef: number[] = [];
  for (let v = 0; v < 8; v++) for (let u = 0; u < 8; u++) { let s = 0; for (let y = 0; y < N; y++) s += rows[y][u] * COS[v][y]; coef.push(s); }
  const median = coef.slice(1).sort((a, b) => a - b)[31];
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    let nib = 0;
    for (let j = 0; j < 4; j++) nib = (nib << 1) | (coef[i + j] > median + 1e-6 ? 1 : 0);
    hex += nib.toString(16);
  }
  return hex;
}

const pop = (n: number) => { n -= (n >>> 1) & 0x55555555; n = (n & 0x33333333) + ((n >>> 2) & 0x33333333); return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
const split = (h: string): [number, number] => [parseInt(h.slice(0, 8), 16), parseInt(h.slice(8), 16)];
export function hamming(a: string, b: string) {
  const [a1, a2] = split(a), [b1, b2] = split(b);
  return pop((a1 ^ b1) >>> 0) + pop((a2 ^ b2) >>> 0);
}

export interface HashRow { id: string; sha256: string | null; phash: string | null }

/** Groups identical (SHA-256) and look-alike (perceptual hash) rows. Nothing is deleted. */
export function groupDuplicates(rows: HashRow[], maxDistance: number) {
  const parent = rows.map((_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const union = (a: number, b: number) => { parent[find(a)] = find(b); };
  const bySha = new Map<string, number>();
  rows.forEach((r, i) => { if (!r.sha256) return; const j = bySha.get(r.sha256); if (j === undefined) bySha.set(r.sha256, i); else union(i, j); });
  // Nearly featureless hashes (blank or smooth pictures) would all "look alike", so they are skipped.
  const bits = rows.map((r) => {
    if (!r.phash) return null;
    const [a, b] = split(r.phash);
    const set = pop(a >>> 0) + pop(b >>> 0);
    return set < 8 || set > 56 ? null : ([a, b] as const);
  });
  for (let i = 0; i < rows.length; i++) {
    const a = bits[i];
    if (!a) continue;
    for (let j = i + 1; j < rows.length; j++) {
      const b = bits[j];
      if (b && pop((a[0] ^ b[0]) >>> 0) + pop((a[1] ^ b[1]) >>> 0) <= maxDistance) union(i, j);
    }
  }
  const sets = new Map<number, number[]>();
  rows.forEach((_, i) => { const root = find(i); sets.set(root, [...(sets.get(root) ?? []), i]); });
  const out = new Map<string, { group: number; kind: "exact" | "visual" }>();
  let group = 0;
  for (const members of sets.values()) {
    if (members.length < 2) continue;
    group++;
    for (const i of members) {
      const exact = members.some((j) => j !== i && rows[i].sha256 && rows[j].sha256 === rows[i].sha256);
      out.set(rows[i].id, { group, kind: exact ? "exact" : "visual" });
    }
  }
  return out;
}
