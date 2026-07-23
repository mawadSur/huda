// Tests for POST /api/progress — the lesson-completion endpoint.
// Key concerns: auth gate, input validation (lessonId, correct, total),
// score/XP/streak computation, and DB write order. We mock auth and
// Supabase so no network calls are made.

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---- DB mock ---------------------------------------------------------------
const mockMaybeSingle = vi.fn();
// GET reads the lesson_progress list with a single .eq() and awaits it, whereas
// POST chains a second .eq().maybeSingle(). So the first .eq() result must be
// both chainable (POST) and awaitable (GET): `then` resolves to mockListResult().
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
  if (table === "lesson_progress") {
    return { select: mockSelect, upsert: mockUpsert };
  }
  if (table === "profiles") {
    return { select: mockProfileSelect, update: mockProfileUpdate };
  }
  return {};
});

vi.mock("@/lib/supabase-server", () => ({
  createServerSupabase: async () => ({ from: mockFrom }),
}));

vi.mock("@/lib/auth", () => ({
  getOptionalUser: vi.fn(),
}));

import { GET, POST } from "@/app/api/progress/route";
import { getOptionalUser } from "@/lib/auth";

function makeRequest(body: unknown): Request {
  return new Request("http://localhost/api/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const DEFAULT_BODY = { lessonId: "alphabet-1", correct: 8, total: 10 };

const DEFAULT_PROFILE = {
  xp: 100,
  streak: 3,
  last_active_date: "2026-06-21",
  level: "A1",
};

beforeEach(() => {
  vi.clearAllMocks();
  // First completion (no existing row)
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  mockUpsert.mockResolvedValue({ error: null });
  mockProfileSingle.mockResolvedValue({ data: DEFAULT_PROFILE, error: null });
  mockProfileUpdateEq.mockResolvedValue({ error: null });
  mockListResult.mockReturnValue({ data: [], error: null });
});

// ---------------------------------------------------------------------------
// Auth gate
// ---------------------------------------------------------------------------
describe("POST /api/progress — auth", () => {
  it("returns 401 when not signed in", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue(null);
    const res = await POST(makeRequest(DEFAULT_BODY));
    expect(res.status).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------
describe("POST /api/progress — validation", () => {
  beforeEach(() => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
  });

  it("returns 400 for an unknown lessonId", async () => {
    const res = await POST(makeRequest({ lessonId: "nonexistent-99", correct: 5, total: 10 }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when lessonId is missing", async () => {
    const res = await POST(makeRequest({ correct: 5, total: 10 }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when total is 0", async () => {
    const res = await POST(makeRequest({ ...DEFAULT_BODY, total: 0 }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when total is negative", async () => {
    const res = await POST(makeRequest({ ...DEFAULT_BODY, total: -5 }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when correct is not a number", async () => {
    const res = await POST(makeRequest({ ...DEFAULT_BODY, correct: "eight" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 for non-JSON body", async () => {
    const req = new Request("http://localhost/api/progress", {
      method: "POST",
      body: "garbage",
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// Happy path — first completion
// ---------------------------------------------------------------------------
describe("POST /api/progress — first completion", () => {
  beforeEach(() => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
  });

  it("returns score, stars, earnedXp, streak, firstCompletion=true", async () => {
    const res = await POST(makeRequest({ lessonId: "alphabet-1", correct: 10, total: 10 }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.score).toBe(100);
    expect(json.stars).toBe(3);
    expect(json.firstCompletion).toBe(true);
    // XP = 10 correct × 10 + 20 first-completion bonus
    expect(json.earnedXp).toBe(120);
  });

  it("clamps correct to total when correct > total", async () => {
    const res = await POST(makeRequest({ lessonId: "alphabet-1", correct: 15, total: 10 }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.score).toBe(100);
  });

  it("clamps correct to 0 when correct is negative", async () => {
    const res = await POST(makeRequest({ lessonId: "alphabet-1", correct: -3, total: 10 }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.score).toBe(0);
  });

  it("returns score=0 and stars=0 when correct=0 (zero-score first completion)", async () => {
    const res = await POST(makeRequest({ lessonId: "alphabet-1", correct: 0, total: 10 }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.score).toBe(0);
    expect(json.stars).toBe(0);
    // XP = 0 correct × 10 + 20 first-completion bonus
    expect(json.earnedXp).toBe(20);
    expect(json.firstCompletion).toBe(true);
  });

  it("floors floating-point correct and total inputs", async () => {
    // correct=7.8, total=10.2 → floor → 7/10 → score=70, 2 stars
    const res = await POST(makeRequest({ lessonId: "alphabet-1", correct: 7.8, total: 10.2 }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.score).toBe(70);
    expect(json.stars).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// Re-completion — no first-completion bonus
// ---------------------------------------------------------------------------
describe("POST /api/progress — re-completion", () => {
  beforeEach(() => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
    mockMaybeSingle.mockResolvedValue({
      data: { status: "completed", best_score: 70, stars: 2 },
      error: null,
    });
  });

  it("does not award the first-completion bonus", async () => {
    const res = await POST(makeRequest({ lessonId: "alphabet-1", correct: 5, total: 10 }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.firstCompletion).toBe(false);
    // XP = 5 × 10, no bonus
    expect(json.earnedXp).toBe(50);
  });

  it("does not downgrade best_score when new score is lower than existing", async () => {
    // existing best_score=70; new correct=3/10 → score=30 (lower).
    // The upsert must store Math.max(70, 30) = 70, not 30.
    mockMaybeSingle.mockResolvedValue({
      data: { status: "completed", best_score: 70, stars: 2 },
      error: null,
    });
    await POST(makeRequest({ lessonId: "alphabet-1", correct: 3, total: 10 }));
    const upsertArg = mockUpsert.mock.calls[0][0];
    expect(upsertArg.best_score).toBe(70);
  });

  it("does not downgrade stars when new score earns fewer stars", async () => {
    // existing stars=3 (from a 90% run); new score=50% → 1 star.
    // The upsert must store Math.max(3, 1) = 3.
    mockMaybeSingle.mockResolvedValue({
      data: { status: "completed", best_score: 90, stars: 3 },
      error: null,
    });
    await POST(makeRequest({ lessonId: "alphabet-1", correct: 5, total: 10 }));
    const upsertArg = mockUpsert.mock.calls[0][0];
    expect(upsertArg.stars).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// DB failure paths
// ---------------------------------------------------------------------------
describe("POST /api/progress — DB errors", () => {
  beforeEach(() => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
  });

  it("returns 500 when existing progress read fails", async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: "read fail" } });
    const res = await POST(makeRequest(DEFAULT_BODY));
    expect(res.status).toBe(500);
  });

  it("returns 500 when upsert fails", async () => {
    mockUpsert.mockResolvedValue({ error: { message: "upsert fail" } });
    const res = await POST(makeRequest(DEFAULT_BODY));
    expect(res.status).toBe(500);
  });

  it("returns 500 when profile read fails", async () => {
    mockProfileSingle.mockResolvedValue({ data: null, error: { message: "profile fail" } });
    const res = await POST(makeRequest(DEFAULT_BODY));
    expect(res.status).toBe(500);
  });

  it("returns 500 when profile update fails", async () => {
    mockProfileUpdateEq.mockResolvedValue({ error: { message: "update fail" } });
    const res = await POST(makeRequest(DEFAULT_BODY));
    expect(res.status).toBe(500);
  });
});

// ---------------------------------------------------------------------------
// GET — profile + per-lesson progress snapshot (drives the /learn skill tree)
// ---------------------------------------------------------------------------
describe("GET /api/progress — snapshot", () => {
  it("returns 401 when not signed in", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it("returns the profile and a per-lesson progress map", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
    mockProfileSingle.mockResolvedValue({
      data: { xp: 250, streak: 4, level: "A2" },
      error: null,
    });
    mockListResult.mockReturnValue({
      data: [
        { lesson_id: "alphabet-1", status: "completed", best_score: 90, stars: 3 },
        { lesson_id: "alphabet-2", status: "in_progress", best_score: 40, stars: 1 },
      ],
      error: null,
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.profile).toEqual({ xp: 250, streak: 4, level: "A2" });
    expect(json.lessons["alphabet-1"]).toEqual({
      status: "completed",
      best_score: 90,
      stars: 3,
    });
    expect(json.lessons["alphabet-2"].stars).toBe(1);
  });

  it("returns 500 when the profile read fails", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
    mockProfileSingle.mockResolvedValue({ data: null, error: { message: "boom" } });
    const res = await GET();
    expect(res.status).toBe(500);
  });

  it("coerces null xp and streak to 0 in the response", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
    // Simulate a fresh profile where xp and streak columns are NULL in the DB.
    mockProfileSingle.mockResolvedValue({
      data: { xp: null, streak: null, level: "A0" },
      error: null,
    });
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.profile.xp).toBe(0);
    expect(json.profile.streak).toBe(0);
  });
});
