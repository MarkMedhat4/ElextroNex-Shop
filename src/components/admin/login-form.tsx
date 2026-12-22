"use client";
import { useActionState } from "react";
import { adminLogin } from "@/app/actions/admin-auth";
import type { ActionResult } from "@/lib/validation/schemas";
import { Alert, Field, Input } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";

export function AdminLoginForm() {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(adminLogin, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      {state && !state.ok && <Alert kind="error">{state.message}</Alert>}
      <Field label="Username" htmlFor="username"><Input id="username" name="username" autoComplete="username" required dir="ltr" /></Field>
      <Field label="Password" htmlFor="password"><Input id="password" name="password" type="password" autoComplete="current-password" required dir="ltr" /></Field>
      <Button size="lg" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
