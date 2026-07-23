// Tests for src/lib/supabase-browser.ts — the browser-side Supabase client.
// This module has zero test coverage; the key concerns are the missing-env
// error path, the singleton caching behaviour, and the happy path.
//
// We cannot call createBrowserSupabase() directly in a Node.js test because
// @supabase/ssr's createBrowserClient relies on browser APIs. We mock the
// SSR library so no browser globals are required.

import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCreateBrowserClient = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createBrowserClient: mockCreateBrowserClient,
}));

// Reset module state between tests so the cached singleton doesn't leak.
beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Missing environment variables
// ---------------------------------------------------------------------------
describe("createBrowserSupabase — missing env vars", () => {
  it("throws when NEXT_PUBLIC_SUPABASE_URL is absent", async () => {
    const orig = process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
    try {
      const { createBrowserSupabase } = await import("@/lib/supabase-browser");
      expect(() => createBrowserSupabase()).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
    } finally {
      process.env.NEXT_PUBLIC_SUPABASE_URL = orig;
    }
  });

  it("throws when NEXT_PUBLIC_SUPABASE_ANON_KEY is absent", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    const orig = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    try {
      const { createBrowserSupabase } = await import("@/lib/supabase-browser");
      expect(() => createBrowserSupabase()).toThrow(/NEXT_PUBLIC_SUPABASE_ANON_KEY/);
    } finally {
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = orig;
    }
  });
});

// ---------------------------------------------------------------------------
// Happy path + caching
// ---------------------------------------------------------------------------
describe("createBrowserSupabase — happy path", () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  it("calls createBrowserClient with the configured URL and anon key", async () => {
    const fakeClient = { auth: {} };
    mockCreateBrowserClient.mockReturnValue(fakeClient);
    const { createBrowserSupabase } = await import("@/lib/supabase-browser");

    const result = createBrowserSupabase();

    expect(mockCreateBrowserClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "anon-key",
    );
    expect(result).toBe(fakeClient);
  });

  it("returns the same cached instance on subsequent calls", async () => {
    const fakeClient = { auth: {} };
    mockCreateBrowserClient.mockReturnValue(fakeClient);
    const { createBrowserSupabase } = await import("@/lib/supabase-browser");

    const first = createBrowserSupabase();
    const second = createBrowserSupabase();

    expect(first).toBe(second);
    // createBrowserClient should only be called once (second call hits cache).
    expect(mockCreateBrowserClient).toHaveBeenCalledOnce();
  });
});
