// Gaps in the existing env.test.ts — requireServiceEnv and the
// supabaseAuthConfigured / supabaseServiceConfigured flags are not tested.

import { describe, it, expect, beforeEach, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
});

// ---------------------------------------------------------------------------
// requireServiceEnv
// ---------------------------------------------------------------------------
describe("requireServiceEnv", () => {
  it("throws when NEXT_PUBLIC_SUPABASE_URL is missing", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
    const { requireServiceEnv } = await import("@/lib/env");
    expect(() => requireServiceEnv()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("throws when SUPABASE_SERVICE_ROLE_KEY is missing", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const { requireServiceEnv } = await import("@/lib/env");
    expect(() => requireServiceEnv()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/);
  });

  it("returns url + serviceKey when both are set", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "sk-secret";
    const { requireServiceEnv } = await import("@/lib/env");
    const { url, serviceKey } = requireServiceEnv();
    expect(url).toBe("https://example.supabase.co");
    expect(serviceKey).toBe("sk-secret");
  });
});

// ---------------------------------------------------------------------------
// supabaseAuthConfigured flag
// ---------------------------------------------------------------------------
describe("supabaseAuthConfigured", () => {
  it("is false when NEXT_PUBLIC_SUPABASE_ANON_KEY is absent", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const { supabaseAuthConfigured } = await import("@/lib/env");
    expect(supabaseAuthConfigured).toBe(false);
  });

  it("is true when both public URL and anon key are present", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
    const { supabaseAuthConfigured } = await import("@/lib/env");
    expect(supabaseAuthConfigured).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// supabaseServiceConfigured flag
// ---------------------------------------------------------------------------
describe("supabaseServiceConfigured", () => {
  it("is false when SUPABASE_SERVICE_ROLE_KEY is absent", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const { supabaseServiceConfigured } = await import("@/lib/env");
    expect(supabaseServiceConfigured).toBe(false);
  });

  it("is true when both URL and service key are set", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "sk-secret";
    const { supabaseServiceConfigured } = await import("@/lib/env");
    expect(supabaseServiceConfigured).toBe(true);
  });
});
