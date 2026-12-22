"use client";
import { Button } from "@/components/ui/button";

export default function AdminError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto max-w-md p-10 text-center">
      <h1 className="text-xl font-bold text-navy">Admin error</h1>
      <p className="mt-2 text-sm text-muted-foreground">The request failed. Check the server logs and that your Supabase environment variables and migrations are in place (see README → Troubleshooting).</p>
      <Button className="mt-6" onClick={reset}>Retry</Button>
    </main>
  );
}
