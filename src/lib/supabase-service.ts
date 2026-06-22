// Service-role Supabase client. SERVER-ONLY. Bypasses RLS, so every caller
// must scope queries by user_id explicitly. Used by the AI content cache
// (content_cache table) which has no per-user RLS policy. Never import this
// from a "use client" component.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireServiceEnv } from "./env";

let cached: SupabaseClient | null = null;

export function createServiceSupabase(): SupabaseClient {
  if (cached) return cached;
  const { url, serviceKey } = requireServiceEnv();
  cached = createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  return cached;
}
