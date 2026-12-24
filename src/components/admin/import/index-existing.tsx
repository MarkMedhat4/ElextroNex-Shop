"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { productImageUrl } from "@/lib/shop/types";
import { perceptualHash, sha256Hex } from "./analyze";
import { api } from "./client";

export function IndexExisting({ count }: { count: number }) {
  const [state, setState] = useState("");
  async function run() {
    setState("Working…");
    let ok = 0, failed = 0;
    try {
      const { images } = await api<{ images: { id: string; storage_path: string }[] }>("/api/admin/import/existing");
      for (const img of images) {
        try {
          const res = await fetch(productImageUrl(img.storage_path)!);
          if (!res.ok) throw new Error();
          const blob = await res.blob();
          const bitmap = await createImageBitmap(blob);
          await api("/api/admin/import/existing", { id: img.id, sha256: await sha256Hex(await blob.arrayBuffer()), phash: perceptualHash(bitmap) });
          bitmap.close(); ok++;
        } catch { failed++; }
        setState(`Indexed ${ok} of ${images.length}${failed ? `, ${failed} failed` : ""}`);
      }
    } catch (e) { setState((e as Error).message); }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <span>{count} images already in your store have no fingerprint, so duplicates of them cannot be detected yet.</span>
      <Button size="sm" variant="outline" onClick={run} disabled={state === "Working…"}>Index existing images</Button>
      <span role="status" className="text-muted-foreground">{state}</span>
    </div>
  );
}
