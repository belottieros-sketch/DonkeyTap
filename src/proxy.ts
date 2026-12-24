import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { PARTNER_CODE, REF_COOKIE } from "@/lib/editor/constants";
import { publicEnv } from "@/lib/env";

/**
 * Proxy (ex middleware, Next.js 16): rinnova i cookie della sessione Supabase
 * prima delle pagine dell'editor. Non decide i permessi: li controllano le
 * pagine e, in ultimo, le regole RLS del database.
 */
export async function proxy(request: NextRequest) {
  // Indirizzi corti (fase A, docs/PIANO-SITO.md): /p/{nome}/… porta per sempre a /{nome}/….
  if (request.nextUrl.pathname.startsWith("/p/")) {
    const url = request.nextUrl.clone();
    url.pathname = request.nextUrl.pathname.slice(2);
    return NextResponse.redirect(url, 308);
  }
  if (request.nextUrl.pathname === "/crea") return rememberPartner(request);
  let response = NextResponse.next({ request });
  const env = publicEnv();
  const supabase = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  await supabase.auth.getClaims();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

/**
 * Link di un partner (/crea?ref=CODICE, T6): il codice resta 30 giorni in un
 * cookie tecnico e alla creazione dell'organizzazione registra l'attribuzione.
 */
function rememberPartner(request: NextRequest) {
  const response = NextResponse.next({ request });
  const ref = request.nextUrl.searchParams.get("ref")?.trim().toUpperCase() ?? "";
  if (PARTNER_CODE.test(ref)) {
    response.cookies.set(REF_COOKIE, ref, { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 60 * 60 * 24 * 30 });
  }
  return response;
}

export const config = {
  matcher: ["/p/:path*", "/crea", "/app/:path*", "/accedi", "/entra", "/rubrica", "/account", "/riscatta/:path*"],
};
