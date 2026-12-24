/**
 * Node-only helpers for the CLI importer. Pure helpers live in src/lib/import/names.ts.
 * Original image bytes are never modified; this module only reads names and hashes.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parsePath, type ScannedFile } from "../../src/lib/import/names";

export * from "../../src/lib/import/names";
export const IMAGE_EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);
export const MIME: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };

export function scanDir(root: string): ScannedFile[] {
  const out: ScannedFile[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) walk(abs);
      else if (IMAGE_EXT.has(path.extname(e.name).toLowerCase())) {
        const rel = path.relative(root, abs);
        out.push({ abs, rel, ext: path.extname(e.name).toLowerCase(), ...parsePath(rel) });
      }
    }
  };
  walk(root);
  return out.sort((a, b) => a.rel.localeCompare(b.rel));
}

export const sha256File = (file: string) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

