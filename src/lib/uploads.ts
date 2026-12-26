import "server-only";
import { randomUUID } from "node:crypto";

// Vercel rejects request bodies over 4.5 MB, so uploads stay below that.
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Identifies an image by its magic bytes (never trusts the client-provided type or extension). */
export function sniffImage(buf: Uint8Array): { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" } | null {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (buf.length > 12 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { mime: "image/png", ext: "png" };
  if (buf.length > 12 && String.fromCharCode(...buf.slice(0, 4)) === "RIFF" && String.fromCharCode(...buf.slice(8, 12)) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

export type UploadCheck = { ok: true; bytes: Uint8Array; mime: string; ext: string; path: (prefix: string) => string } | { ok: false; reason: "missing" | "too_large" | "bad_type" };

export async function checkImageFile(file: FormDataEntryValue | null): Promise<UploadCheck> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, reason: "missing" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, reason: "too_large" };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { ok: false, reason: "bad_type" };
  return { ok: true, bytes, mime: kind.mime, ext: kind.ext, path: (prefix) => `${prefix}/${randomUUID()}.${kind.ext}` };
}

export function sniffAttachment(buf: Uint8Array): { mime: string; ext: string } | null {
  if (buf.length > 12 && String.fromCharCode(...buf.slice(0, 5)) === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  return sniffImage(buf);
}
