import { NextResponse, type NextRequest } from "next/server";
import { LOCALE_COOKIE, defaultLocale, isLocale, locales } from "@/lib/i18n/config";
import { refreshSession } from "@/lib/supabase/proxy-session";

const PUBLIC_FILE = /\.(?:png|jpg|jpeg|webp|svg|ico|gif|css|js|map|txt|woff2?|ttf)$/i;

function preferredLocale(req: NextRequest) {
  const cookie = req.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(cookie)) return cookie;
  const accept = req.headers.get("accept-language")?.toLowerCase() ?? "";
  return accept.startsWith("ar") ? "ar" : defaultLocale;
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/api") || pathname.startsWith("/_next") || PUBLIC_FILE.test(pathname)) {
    return NextResponse.next();
  }

  // Admin area: never localized; session refreshed; authorization is enforced again server-side.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    const { response } = await refreshSession(request, NextResponse.next());
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  const hasLocale = locales.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
  if (!hasLocale) {
    const url = request.nextUrl.clone();
    url.pathname = `/${preferredLocale(request)}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const { response } = await refreshSession(request, NextResponse.next());
  const lang = pathname.split("/")[1];
  if (request.cookies.get(LOCALE_COOKIE)?.value !== lang) {
    response.cookies.set(LOCALE_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  }
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
