// Server-side Supabase client (RLS-aware). Use inside server components,
// server actions, and route handlers that should respect the user's session.
// Cookie writes during a Server Component render are silently swallowed —
// middleware handles the refresh on the next navigation.

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { requireAuthEnv } from "./env";

export async function createServerSupabase() {
  const { url, anonKey } = requireAuthEnv();
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll().map((c) => ({ name: c.name, value: c.value }));
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components can't write cookies. Middleware refreshes
          // the session on the next navigation.
        }
      },
    },
  });
}
