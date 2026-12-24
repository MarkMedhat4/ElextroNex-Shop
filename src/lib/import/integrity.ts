/** Structural checks: browsers happily render truncated files, so decoding alone is not enough. */
export function sniffKind(b: Uint8Array): "jpeg" | "png" | "webp" | null {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b.length > 12 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (b.length > 12 && String.fromCharCode(...b.subarray(0, 4)) === "RIFF" && String.fromCharCode(...b.subarray(8, 12)) === "WEBP") return "webp";
  return null;
}

function includesNearEnd(b: Uint8Array, marker: number[]) {
  const from = Math.max(0, b.length - 65536);
  for (let i = b.length - marker.length; i >= from; i--) if (marker.every((m, k) => b[i + k] === m)) return true;
  return false;
}

export function isTruncated(b: Uint8Array): boolean {
  const kind = sniffKind(b);
  if (kind === "jpeg") return !includesNearEnd(b, [0xff, 0xd9]);
  if (kind === "png") return !includesNearEnd(b, [0x49, 0x45, 0x4e, 0x44]);
  if (kind === "webp") return (b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24)) + 8 > b.length;
  return false;
}
