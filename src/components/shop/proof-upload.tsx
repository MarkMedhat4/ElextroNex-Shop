"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/lib/i18n";
import { Alert } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function ProofUpload({ orderId, t, label }: { orderId: string; t: Dictionary; label: string }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const file = ref.current?.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setMsg({ kind: "error", text: t.payment.uploadHint }); return; }
    setBusy(true); setMsg(null);
    const fd = new FormData(); fd.set("file", file);
    try {
      const res = await fetch(`/api/orders/${orderId}/proof`, { method: "POST", body: fd });
      if (res.ok) { setMsg({ kind: "success", text: t.payment.uploaded }); if (ref.current) ref.current.value = ""; router.refresh(); }
      else setMsg({ kind: "error", text: res.status === 400 ? t.payment.uploadHint : t.common.error });
    } catch { setMsg({ kind: "error", text: t.common.error }); }
    setBusy(false);
  }
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3">
      <label className="text-sm font-medium" htmlFor="proof">{label}</label>
      <input id="proof" ref={ref} type="file" accept="image/png,image/jpeg,image/webp" required className="block w-full cursor-pointer rounded-lg border border-border bg-white text-sm file:me-3 file:h-11 file:cursor-pointer file:border-0 file:bg-sky-100 file:px-4 file:font-semibold file:text-navy" />
      <p className="text-xs text-muted-foreground">{t.payment.uploadHint}</p>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <Button disabled={busy} className="self-start">{busy ? t.common.loading : t.payment.upload}</Button>
    </form>
  );
}
