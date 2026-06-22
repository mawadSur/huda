// Refreshes the Supabase auth session and guards protected routes. Next.js 16
// renamed the "middleware" file convention to "proxy"; the function still acts
// as pre-rendering middleware.
//
// Protected routes (require a session) redirect to /login?next=… when signed
// out. Auth routes just get a session refresh. Everything else (the marketing
// landing page, static assets) is skipped. No-ops when Supabase isn't
// configured so a fresh deploy without env vars still serves the landing page.

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { requireAuthEnv, supabaseAuthConfigured } from "@/lib/env";

const PROTECTED_PREFIXES = ["/learn", "/onboarding", "/placement", "/profile"];
const AUTH_PREFIXES = ["/login", "/signup", "/auth"];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((p) => pathname.startsWith(p));
  const isAuth = AUTH_PREFIXES.some((p) => pathname.startsWith(p));

  if (!isProtected && !isAuth) return NextResponse.next();
  if (!supabaseAuthConfigured) return NextResponse.next();

  let response = NextResponse.next({ request });
  const { url, anonKey } = requireAuthEnv();
  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll().map((c) => ({ name: c.name, value: c.value }));
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const { data: userRes } = await supabase.auth.getUser();

  if (isProtected && !userRes.user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/learn/:path*",
    "/onboarding/:path*",
    "/placement/:path*",
    "/profile/:path*",
    "/login",
    "/signup",
    "/auth/:path*",
  ],
};
