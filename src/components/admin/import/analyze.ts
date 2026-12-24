/** Browser-side image analysis. Files are read locally; nothing is uploaded here. */
import { ALLOWED_EXT, MAX_PIXELS, MAX_SOURCE_BYTES, type ImportConfig } from "@/lib/import/config";
import { phashFromGray } from "@/lib/import/hash";
import { isTruncated, sniffKind } from "@/lib/import/integrity";

export interface Analysed {
  rel_path: string; size_bytes: number; error: string | null; mime: "image/jpeg" | "image/png" | "image/webp" | null;
  width: number | null; height: number | null; sha256: string | null; phash: string | null; thumb: string | null;
}

export async function sha256Hex(bytes: ArrayBuffer) {
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function draw(source: CanvasImageSource, w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); // transparent PNGs hash like white-background photos
  g.imageSmoothingQuality = "high";
  g.drawImage(source, 0, 0, w, h);
  return c;
}

export function perceptualHash(source: CanvasImageSource) {
  const data = draw(source, 32, 32).getContext("2d")!.getImageData(0, 0, 32, 32).data;
  const gray = new Float64Array(1024);
  for (let i = 0; i < 1024; i++) gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  return phashFromGray(gray);
}

const fit = (w: number, h: number, max: number) => { const s = Math.min(1, max / Math.max(w, h)); return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))] as const; };

export async function analyseFile(file: File, relPath: string): Promise<Analysed> {
  const out: Analysed = { rel_path: relPath, size_bytes: file.size, error: null, mime: null, width: null, height: null, sha256: null, phash: null, thumb: null };
  const fail = (error: string) => ({ ...out, error });
  const ext = relPath.split(".").pop()?.toLowerCase() ?? "";
  if (!(ALLOWED_EXT as readonly string[]).includes(ext)) return fail("Unsupported file type");
  if (file.size === 0) return fail("Empty file");
  if (file.size > MAX_SOURCE_BYTES) return fail("File is larger than 25 MB");
  let buffer: ArrayBuffer;
  try { buffer = await file.arrayBuffer(); } catch { return fail("Could not read the file"); }
  const bytes = new Uint8Array(buffer);
  const kind = sniffKind(bytes); // trust the content, not the extension
  if (!kind) return fail("Not a JPG, PNG or WebP image");
  if (isTruncated(bytes)) return fail("Corrupted: the file is incomplete");
  out.sha256 = await sha256Hex(buffer);
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { return fail("Corrupted: the image cannot be decoded"); }
  try {
    if (bitmap.width * bitmap.height > MAX_PIXELS) return fail("Image dimensions are too large");
    const thumb = draw(bitmap, ...fit(bitmap.width, bitmap.height, 200));
    let url = thumb.toDataURL("image/webp", 0.7);
    if (!url.startsWith("data:image/webp")) url = thumb.toDataURL("image/jpeg", 0.7);
    return { ...out, mime: `image/${kind}`, width: bitmap.width, height: bitmap.height, phash: perceptualHash(thumb), thumb: url };
  } finally { bitmap.close(); }
}

/** Optimised copy for upload. The file on the computer is never changed. */
export async function prepareUpload(file: File, cfg: ImportConfig) {
  const bitmap = await createImageBitmap(file);
  try {
    const original = { blob: file as Blob, ext: (file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg") as "png" | "webp" | "jpg", width: bitmap.width, height: bitmap.height };
    if (!cfg.optimize) return original;
    const [w, h] = fit(bitmap.width, bitmap.height, cfg.maxDimension);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", cfg.quality));
    // Keep the original when the browser cannot write WebP or optimising would not help.
    if (!blob || blob.type !== "image/webp" || (blob.size >= file.size && w === bitmap.width)) return original;
    return { blob, ext: "webp" as const, width: w, height: h };
  } finally { bitmap.close(); }
}
