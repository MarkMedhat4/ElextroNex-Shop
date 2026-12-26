"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/fields";
import type { Dictionary } from "@/lib/i18n";
import { uploadAttachment } from "./upload";

export function AddFile({ requestId, t }: { requestId: string; t: Dictionary }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <div className="mt-4 flex flex-col gap-2">
      {failed && <Alert kind="error">{t.sreq.badFile}</Alert>}
      <label className="text-sm font-medium text-foreground">{pending ? t.common.loading : t.sreq.addFile}
        <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" disabled={pending}
          className="mt-1 block w-full text-sm file:me-3 file:h-11 file:rounded-lg file:border-0 file:bg-sky-100 file:px-4 file:font-semibold file:text-navy"
          onChange={(e) => {
            const input = e.currentTarget; const file = input.files?.[0];
            if (!file) return;
            setFailed(false);
            start(async () => { if (await uploadAttachment(requestId, file)) router.refresh(); else setFailed(true); input.value = ""; });
          }} />
      </label>
    </div>
  );
}
