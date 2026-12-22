"use client";
import { useActionState } from "react";
import Link from "next/link";
import { loginAction, registerAction, updateProfileAction, addAddressAction } from "@/app/actions/auth";
import type { ActionResult } from "@/lib/validation/schemas";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n";
import { Alert, Field, Input, Select } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { EGYPT_GOVERNORATES } from "@/lib/shop/types";

type S = ActionResult | null;

export function LoginForm({ lang, t, next }: { lang: Locale; t: Dictionary; next?: string }) {
  const [state, action, pending] = useActionState<S, FormData>(loginAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="lang" value={lang} /><input type="hidden" name="next" value={next ?? ""} />
      {state && !state.ok && <Alert kind="error">{state.message}</Alert>}
      <Field label={t.common.email} htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" required dir="ltr" /></Field>
      <Field label={t.common.password} htmlFor="password"><Input id="password" name="password" type="password" autoComplete="current-password" required dir="ltr" /></Field>
      <Button disabled={pending} size="lg">{pending ? t.common.loading : t.common.signIn}</Button>
      <p className="text-center text-sm text-muted-foreground">{t.account.noAccount} <Link className="font-semibold text-navy underline" href={`/${lang}/account/register`}>{t.common.signUp}</Link></p>
    </form>
  );
}

export function RegisterForm({ lang, t }: { lang: Locale; t: Dictionary }) {
  const [state, action, pending] = useActionState<S, FormData>(registerAction, null);
  const fe = state && !state.ok ? state.fieldErrors ?? {} : {};
  const pwHint = lang === "ar" ? "10 أحرف على الأقل مع حروف وأرقام" : "At least 10 characters with letters and numbers";
  const err = (k: string) => (fe[k] ? (lang === "ar" ? "قيمة غير صالحة" : "Invalid value") : undefined);
  if (state?.ok) return <Alert kind="success">{t.account.checkEmail}</Alert>;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="lang" value={lang} />
      {state && !state.ok && <Alert kind="error">{state.message}</Alert>}
      <Field label={t.common.fullName} htmlFor="full_name" error={err("full_name")}><Input id="full_name" name="full_name" autoComplete="name" required /></Field>
      <Field label={t.common.email} htmlFor="email" error={err("email")}><Input id="email" name="email" type="email" autoComplete="email" required dir="ltr" /></Field>
      <Field label={t.common.phone} htmlFor="phone" error={err("phone")}><Input id="phone" name="phone" type="tel" autoComplete="tel" required dir="ltr" /></Field>
      <Field label={t.common.password} htmlFor="password" hint={pwHint} error={err("password")}><Input id="password" name="password" type="password" autoComplete="new-password" required dir="ltr" /></Field>
      <Button disabled={pending} size="lg">{pending ? t.common.loading : t.common.signUp}</Button>
      <p className="text-center text-sm text-muted-foreground">{t.account.haveAccount} <Link className="font-semibold text-navy underline" href={`/${lang}/account/login`}>{t.common.signIn}</Link></p>
    </form>
  );
}

export function ProfileForm({ lang, t, defaults }: { lang: Locale; t: Dictionary; defaults: { full_name: string; phone: string } }) {
  const [state, action, pending] = useActionState<S, FormData>(updateProfileAction, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="lang" value={lang} />
      {state?.ok && <Alert kind="success">{t.account.saved}</Alert>}
      {state && !state.ok && <Alert kind="error">{state.message}</Alert>}
      <Field label={t.common.fullName} htmlFor="p_name"><Input id="p_name" name="full_name" defaultValue={defaults.full_name} required /></Field>
      <Field label={t.common.phone} htmlFor="p_phone"><Input id="p_phone" name="phone" type="tel" defaultValue={defaults.phone} required dir="ltr" /></Field>
      <Button disabled={pending} className="self-start">{t.common.save}</Button>
    </form>
  );
}

export function AddressForm({ lang, t }: { lang: Locale; t: Dictionary }) {
  const [state, action, pending] = useActionState<S, FormData>(addAddressAction, null);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="lang" value={lang} />
      {state?.ok && <div className="sm:col-span-2"><Alert kind="success">{t.account.saved}</Alert></div>}
      {state && !state.ok && <div className="sm:col-span-2"><Alert kind="error">{state.message}</Alert></div>}
      <Field label={t.account.label}><Input name="label" defaultValue={lang === "ar" ? "المنزل" : "Home"} required /></Field>
      <Field label={t.common.phone}><Input name="phone" type="tel" required dir="ltr" /></Field>
      <Field label={t.checkout.firstName}><Input name="first_name" required /></Field>
      <Field label={t.checkout.lastName}><Input name="last_name" required /></Field>
      <div className="sm:col-span-2"><Field label={t.checkout.street}><Input name="street" required /></Field></div>
      <Field label={t.checkout.apartment}><Input name="apartment" /></Field>
      <Field label={t.checkout.city}><Input name="city" required /></Field>
      <Field label={t.checkout.state}>
        <Select name="governorate" required defaultValue="">
          <option value="" disabled>—</option>
          {EGYPT_GOVERNORATES.map((g) => <option key={g.en} value={g.en}>{lang === "ar" ? g.ar : g.en}</option>)}
        </Select>
      </Field>
      <Button disabled={pending} className="self-end sm:col-span-2 sm:w-fit">{t.account.addAddress}</Button>
    </form>
  );
}
