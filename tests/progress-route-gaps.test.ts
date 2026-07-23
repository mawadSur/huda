// Gap tests for GET /api/progress — the existing progress-route.test.ts
// covers the profile-read-failed case but omits the lesson_progress rows
// error path (rowsErr branch in the GET handler).

import { describe, it, expect, vi, beforeEach } from "vitest";

// Replicate the mock shape from the main test — rows error is injected via
// mockListResult returning an error.
const mockMaybeSingle = vi.fn();
const mockListResult = vi.fn(() => ({ data: [], error: null }) as { data: unknown; error: unknown });
const mockProgressEq2 = vi.fn(() => ({ maybeSingle: mockMaybeSingle }));
const mockProgressEq1 = vi.fn(() => ({
  eq: mockProgressEq2,
  then: (resolve: (value: { data: unknown; error: unknown }) => void) =>
    resolve(mockListResult()),
}));
const mockSelect = vi.fn(() => ({ eq: mockProgressEq1 }));
const mockUpsert = vi.fn();

const mockProfileSingle = vi.fn();
const mockProfileEq = vi.fn(() => ({ maybeSingle: mockProfileSingle }));
const mockProfileSelect = vi.fn(() => ({ eq: mockProfileEq }));
const mockProfileUpdateEq = vi.fn();
const mockProfileUpdate = vi.fn(() => ({ eq: mockProfileUpdateEq }));

const mockFrom = vi.fn((table: string) => {
  if (table === "lesson_progress") return { select: mockSelect, upsert: mockUpsert };
  if (table === "profiles") return { select: mockProfileSelect, update: mockProfileUpdate };
  return {};
});

vi.mock("@/lib/supabase-server", () => ({
  createServerSupabase: async () => ({ from: mockFrom }),
}));

vi.mock("@/lib/auth", () => ({
  getOptionalUser: vi.fn(),
}));

import { GET } from "@/app/api/progress/route";
import { getOptionalUser } from "@/lib/auth";

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
  mockProfileSingle.mockResolvedValue({ data: { xp: 100, streak: 2, level: "A1" }, error: null });
  mockListResult.mockReturnValue({ data: [], error: null });
  mockUpsert.mockResolvedValue({ error: null });
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  mockProfileUpdateEq.mockResolvedValue({ error: null });
});

// ---------------------------------------------------------------------------
// GET — lesson_progress rows error (rowsErr branch — currently untested)
// ---------------------------------------------------------------------------
describe("GET /api/progress — lesson_progress rows error", () => {
  it("returns 500 when the lesson_progress rows read fails", async () => {
    mockListResult.mockReturnValue({ data: null, error: { message: "rows read fail" } });
    const res = await GET();
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error).toMatch(/progress/i);
  });
});

// ---------------------------------------------------------------------------
// GET — empty lesson progress (zero lessons completed)
// ---------------------------------------------------------------------------
describe("GET /api/progress — empty lesson map", () => {
  it("returns an empty lessons object when no lessons have been started", async () => {
    mockListResult.mockReturnValue({ data: [], error: null });
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.lessons).toEqual({});
  });
});
