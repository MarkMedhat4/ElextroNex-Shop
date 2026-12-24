"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Alert, Field, Input } from "@/components/ui/fields";
import { api } from "./client";

export function NewBatch() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try {
      const { id } = await api<{ id: string }>("/api/admin/import/batches", {
        name: String(fd.get("name")),
        config: { chunkSize: Number(fd.get("chunkSize")), autoApprove: fd.get("autoApprove") === "on", optimize: fd.get("optimize") === "on", maxDimension: Number(fd.get("maxDimension")) },
      });
      router.push(`/admin/images/${id}`);
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="grid items-end gap-4 sm:grid-cols-3">
      <Field label="Batch name" htmlFor="name"><Input id="name" name="name" required maxLength={120} placeholder="Test – 20 images" /></Field>
      <Field label="Files per processing step" htmlFor="chunkSize"><Input id="chunkSize" name="chunkSize" type="number" min={5} max={100} defaultValue={25} required /></Field>
      <Field label="Longest side after optimising (px)" htmlFor="maxDimension"><Input id="maxDimension" name="maxDimension" type="number" min={600} max={4000} defaultValue={1600} required /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="optimize" defaultChecked /> Optimise to WebP before upload</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="autoApprove" /> Auto-approve certain matches (SKU, ID, exact name)</label>
      <Button disabled={busy}>{busy ? "Creating…" : "Create batch"}</Button>
      {error && <div className="sm:col-span-3"><Alert kind="error">{error}</Alert></div>}
    </form>
  );
}
