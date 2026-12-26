import "server-only";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";

/** Sends guests to the login page and back to where they were going. */
export async function signedInUser(lang: string, path: string) {
  const user = await getUser();
  if (!user) redirect(`/${lang}/account/login?next=${encodeURIComponent(`/${lang}${path}`)}`);
  return user;
}
