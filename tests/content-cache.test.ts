// content-cache.ts wraps the Supabase service client, which we mock here.
// getCached/setCached are designed to fail-soft: any error returns null / is
// silently swallowed. Tests verify both the happy path and the failure path.

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---- Minimal Supabase builder mock ----------------------------------------
// We intercept createServiceSupabase (the module that returns the client) and
// inject a controlled fake so no real network calls are made.

const mockMaybeSingle = vi.fn();
const mockEq = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockUpsert = vi.fn();
const mockFrom = vi.fn((table: string) => {
  void table;
  return { select: mockSelect, upsert: mockUpsert };
});

vi.mock("@/lib/supabase-service", () => ({
  createServiceSupabase: () => ({ from: mockFrom }),
}));

// ---- env flag — toggle to test "not configured" path ----------------------
vi.mock("@/lib/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/env")>();
  return { ...actual, supabaseServiceConfigured: true };
});

import { getCached, setCached } from "@/lib/content-cache";

beforeEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// getCached
// ---------------------------------------------------------------------------
describe("getCached", () => {
  it("returns the cached payload on a hit", async () => {
    const payload = { lessonId: "alphabet-1", questions: [] };
    mockMaybeSingle.mockResolvedValue({ data: { payload }, error: null });

    const result = await getCached<typeof payload>("lesson:msa:alphabet-1");
    expect(result).toEqual(payload);
    expect(mockFrom).toHaveBeenCalledWith("content_cache");
    expect(mockSelect).toHaveBeenCalledWith("payload");
    expect(mockEq).toHaveBeenCalledWith("cache_key", "lesson:msa:alphabet-1");
  });

  it("returns null on a cache miss (data is null)", async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await getCached("missing-key")).toBeNull();
  });

  it("returns null when Supabase returns an error", async () => {
    mockMaybeSingle.mockResolvedValue({
      data: null,
      error: { message: "db error" },
    });
    expect(await getCached("any-key")).toBeNull();
  });

  it("returns null (does not throw) when Supabase throws unexpectedly", async () => {
    mockMaybeSingle.mockRejectedValue(new Error("network failure"));
    await expect(getCached("boom")).resolves.toBeNull();
  });

  it("returns null when supabaseServiceConfigured is false", async () => {
    vi.resetModules();
    vi.doMock("@/lib/env", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/lib/env")>();
      return { ...actual, supabaseServiceConfigured: false };
    });
    const { getCached: getCachedFresh } = await import("@/lib/content-cache");
    expect(await getCachedFresh("any-key")).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// setCached
// ---------------------------------------------------------------------------
describe("setCached", () => {
  it("upserts the payload into content_cache", async () => {
    mockUpsert.mockResolvedValue({ error: null });
    await setCached("lesson:msa:alphabet-1", { questions: [1, 2] });
    expect(mockFrom).toHaveBeenCalledWith("content_cache");
    expect(mockUpsert).toHaveBeenCalledWith({
      cache_key: "lesson:msa:alphabet-1",
      payload: { questions: [1, 2] },
    });
  });

  it("does not throw when Supabase upsert fails", async () => {
    mockUpsert.mockRejectedValue(new Error("write failed"));
    await expect(setCached("key", {})).resolves.toBeUndefined();
  });

  it("does nothing when supabaseServiceConfigured is false", async () => {
    vi.resetModules();
    vi.doMock("@/lib/env", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/lib/env")>();
      return { ...actual, supabaseServiceConfigured: false };
    });
    const { setCached: setCachedFresh } = await import("@/lib/content-cache");
    await setCachedFresh("key", { foo: 1 });
    expect(mockUpsert).not.toHaveBeenCalled();
  });
});
