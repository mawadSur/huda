// Optional rate limiting for the AI endpoints, backed by Upstash Redis.
// When Redis isn't configured (local dev, or a deploy that hasn't wired it),
// `limit()` is a no-op that always allows — so the app still works, it just
// isn't protected. Wire KV_REST_API_URL / KV_REST_API_TOKEN to enable.

import { redisConfigured, requireRedisEnv } from "./env";

type Limiter = { limit: (key: string) => Promise<{ success: boolean }> };

let cached: Limiter | null = null;

async function getLimiter(): Promise<Limiter | null> {
  if (!redisConfigured) return null;
  if (cached) return cached;
  const { Ratelimit } = await import("@upstash/ratelimit");
  const { Redis } = await import("@upstash/redis");
  const { url, token } = requireRedisEnv();
  cached = new Ratelimit({
    redis: new Redis({ url, token }),
    // 30 AI generations per minute per user — generous for a learner, but
    // caps a runaway client or abusive script.
    limiter: Ratelimit.slidingWindow(30, "60 s"),
    prefix: "huda:ai",
  });
  return cached;
}

// Returns true if the request is allowed. Never throws on a Redis hiccup —
// fails open so a transient Redis error doesn't break a lesson.
export async function allowAiRequest(identifier: string): Promise<boolean> {
  try {
    const limiter = await getLimiter();
    if (!limiter) return true;
    const { success } = await limiter.limit(identifier);
    return success;
  } catch {
    return true;
  }
}
