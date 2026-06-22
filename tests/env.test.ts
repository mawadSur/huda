import { describe, it, expect, beforeEach, vi } from "vitest";

// env.ts reads all env vars at module-level (const ANTHROPIC_KEY = process.env.X).
// The only way to test different env states is to:
//   1. patch process.env BEFORE the import
//   2. call vi.resetModules() so the next dynamic import re-evaluates the file
// We reset modules before every test to guarantee a clean slate.

beforeEach(() => {
  vi.resetModules();
});

// ---------------------------------------------------------------------------
// requireAnthropicKey
// ---------------------------------------------------------------------------
describe("requireAnthropicKey", () => {
  it("returns the key when ANTHROPIC_API_KEY is set", async () => {
    process.env.ANTHROPIC_API_KEY = "test-key-123";
    const { requireAnthropicKey } = await import("@/lib/env");
    expect(requireAnthropicKey()).toBe("test-key-123");
  });

  it("throws when ANTHROPIC_API_KEY is missing", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const { requireAnthropicKey } = await import("@/lib/env");
    expect(() => requireAnthropicKey()).toThrow(/ANTHROPIC_API_KEY/);
  });
});

// ---------------------------------------------------------------------------
// requireAuthEnv
// ---------------------------------------------------------------------------
describe("requireAuthEnv", () => {
  it("throws when NEXT_PUBLIC_SUPABASE_URL is missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
    const { requireAuthEnv } = await import("@/lib/env");
    expect(() => requireAuthEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("throws when NEXT_PUBLIC_SUPABASE_ANON_KEY is missing", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const { requireAuthEnv } = await import("@/lib/env");
    expect(() => requireAuthEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
  });

  it("returns url + anonKey when both are set", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    const { requireAuthEnv } = await import("@/lib/env");
    const { url, anonKey } = requireAuthEnv();
    expect(url).toBe("https://example.supabase.co");
    expect(anonKey).toBe("anon-key");
  });
});

// ---------------------------------------------------------------------------
// requireRedisEnv
// ---------------------------------------------------------------------------
describe("requireRedisEnv", () => {
  it("throws when KV_REST_API_URL is missing", async () => {
    delete process.env.KV_REST_API_URL;
    process.env.KV_REST_API_TOKEN = "tok";
    const { requireRedisEnv } = await import("@/lib/env");
    expect(() => requireRedisEnv()).toThrow(/KV_REST_API_URL/);
  });

  it("throws when KV_REST_API_TOKEN is missing", async () => {
    process.env.KV_REST_API_URL = "https://redis.upstash.io";
    delete process.env.KV_REST_API_TOKEN;
    const { requireRedisEnv } = await import("@/lib/env");
    expect(() => requireRedisEnv()).toThrow(/KV_REST_API_TOKEN/);
  });

  it("returns url + token when both are set", async () => {
    process.env.KV_REST_API_URL = "https://redis.upstash.io";
    process.env.KV_REST_API_TOKEN = "secret-tok";
    const { requireRedisEnv } = await import("@/lib/env");
    const { url, token } = requireRedisEnv();
    expect(url).toBe("https://redis.upstash.io");
    expect(token).toBe("secret-tok");
  });
});

// ---------------------------------------------------------------------------
// *Configured boolean flags
// ---------------------------------------------------------------------------
describe("configured flags", () => {
  it("anthropicConfigured is false when ANTHROPIC_API_KEY is absent", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    const { anthropicConfigured } = await import("@/lib/env");
    expect(anthropicConfigured).toBe(false);
  });

  it("anthropicConfigured is true when ANTHROPIC_API_KEY is present", async () => {
    process.env.ANTHROPIC_API_KEY = "any-key";
    const { anthropicConfigured } = await import("@/lib/env");
    expect(anthropicConfigured).toBe(true);
  });

  it("redisConfigured is false when either Redis var is absent", async () => {
    process.env.KV_REST_API_URL = "https://redis.upstash.io";
    delete process.env.KV_REST_API_TOKEN;
    const { redisConfigured } = await import("@/lib/env");
    expect(redisConfigured).toBe(false);
  });
});
