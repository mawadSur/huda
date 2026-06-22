// Read/write the content_cache table (service-role only). AI generators call
// getCached before generating and setCached after, keyed by variety + lesson
// (or test) so the same content isn't paid for twice. Fails soft: a cache
// miss or a Supabase error just means "generate fresh" — never throws.

import { createServiceSupabase } from "./supabase-service";
import { supabaseServiceConfigured } from "./env";
import { log } from "./log";

export async function getCached<T>(key: string): Promise<T | null> {
  if (!supabaseServiceConfigured) return null;
  try {
    const sb = createServiceSupabase();
    const { data, error } = await sb
      .from("content_cache")
      .select("payload")
      .eq("cache_key", key)
      .maybeSingle();
    if (error || !data) return null;
    return data.payload as T;
  } catch (e) {
    log.warn("content_cache.get_failed", { key, error: String(e) });
    return null;
  }
}

export async function setCached(key: string, payload: unknown): Promise<void> {
  if (!supabaseServiceConfigured) return;
  try {
    const sb = createServiceSupabase();
    await sb.from("content_cache").upsert({ cache_key: key, payload });
  } catch (e) {
    log.warn("content_cache.set_failed", { key, error: String(e) });
  }
}
