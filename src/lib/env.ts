// Centralised env access for Supabase + Anthropic + (optional) Upstash Redis.
// Throws loudly if a caller asks for a key that isn't set, rather than
// silently producing a half-configured client. Boolean `*Configured` flags
// let UI/route handlers degrade gracefully when something isn't wired yet.

const PUBLIC_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY;

const REDIS_URL = process.env.KV_REST_API_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN;

export const supabaseAuthConfigured = Boolean(PUBLIC_URL && ANON_KEY);
export const supabaseServiceConfigured = Boolean(PUBLIC_URL && SERVICE_KEY);
export const anthropicConfigured = Boolean(ANTHROPIC_KEY);
export const redisConfigured = Boolean(REDIS_URL && REDIS_TOKEN);

export function requireAuthEnv(): { url: string; anonKey: string } {
  if (!PUBLIC_URL || !ANON_KEY) {
    throw new Error(
      "Supabase auth not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.",
    );
  }
  return { url: PUBLIC_URL, anonKey: ANON_KEY };
}

export function requireServiceEnv(): { url: string; serviceKey: string } {
  if (!PUBLIC_URL || !SERVICE_KEY) {
    throw new Error(
      "Supabase service role not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local. Service role is server-only.",
    );
  }
  return { url: PUBLIC_URL, serviceKey: SERVICE_KEY };
}

export function requireAnthropicKey(): string {
  if (!ANTHROPIC_KEY) {
    throw new Error("ANTHROPIC_API_KEY is not set. Add it to .env.local.");
  }
  return ANTHROPIC_KEY;
}

export function requireRedisEnv(): { url: string; token: string } {
  if (!REDIS_URL || !REDIS_TOKEN) {
    throw new Error(
      "Upstash Redis not configured. Set KV_REST_API_URL and KV_REST_API_TOKEN in .env.local.",
    );
  }
  return { url: REDIS_URL, token: REDIS_TOKEN };
}
