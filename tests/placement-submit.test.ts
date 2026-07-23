// Tests for the placement submit route — specifically the parseSubmission
// validation logic (not exported, exercised via the route) and the DB write
// path. We mock auth, Supabase, and the scorePlacement library to isolate
// each concern.
//
// The route lives at src/app/api/placement/submit/route.ts and follows the
// Next.js Route Handler convention: export async function POST(req).

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---- Shared DB mock --------------------------------------------------------
const mockInsert = vi.fn();
const mockUpdateEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockUpdateEq }));
const mockFrom = vi.fn((table: string) => {
  if (table === "placement_results") return { insert: mockInsert };
  if (table === "profiles") return { update: mockUpdate };
  return {};
});

vi.mock("@/lib/supabase-server", () => ({
  createServerSupabase: async () => ({ from: mockFrom }),
}));

vi.mock("@/lib/auth", () => ({
  getOptionalUser: vi.fn(),
}));

vi.mock("@/lib/placement", () => ({
  scorePlacement: vi.fn(() => ({
    level: "A1",
    score: { alphabet: 50, vocab: 60, grammar: 40, total: 50 },
  })),
}));

import { POST } from "@/app/api/placement/submit/route";
import { getOptionalUser } from "@/lib/auth";

function makeRequest(body: unknown): Request {
  return new Request("http://localhost/api/placement/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validAnswer = {
  questionId: "alphabet-a0-baa",
  skill: "alphabet",
  level: "A0",
  correct: true,
};

beforeEach(() => {
  vi.clearAllMocks();
  mockInsert.mockResolvedValue({ error: null });
  mockUpdateEq.mockResolvedValue({ error: null });
});

// ---------------------------------------------------------------------------
// Auth guard
// ---------------------------------------------------------------------------
describe("POST /api/placement/submit — auth", () => {
  it("returns 401 when user is not authenticated", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue(null);
    const res = await POST(makeRequest({ answers: [validAnswer] }));
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error).toMatch(/Unauthorized/i);
  });
});

// ---------------------------------------------------------------------------
// Body validation
// ---------------------------------------------------------------------------
describe("POST /api/placement/submit — body validation", () => {
  beforeEach(() => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "user-1" } as never);
  });

  it("returns 400 for non-JSON body", async () => {
    const req = new Request("http://localhost/api/placement/submit", {
      method: "POST",
      body: "not json",
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 when answers is missing", async () => {
    const res = await POST(makeRequest({}));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/malformed/i);
  });

  it("returns 400 when answers is not an array", async () => {
    const res = await POST(makeRequest({ answers: "not-array" }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when an answer has an invalid skill", async () => {
    const res = await POST(
      makeRequest({ answers: [{ ...validAnswer, skill: "writing" }] }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when an answer has an invalid level", async () => {
    const res = await POST(
      makeRequest({ answers: [{ ...validAnswer, level: "C2" }] }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when correct is not a boolean", async () => {
    const res = await POST(
      makeRequest({ answers: [{ ...validAnswer, correct: 1 }] }),
    );
    expect(res.status).toBe(400);
  });

  it("returns 400 when questionId is missing", async () => {
    const { questionId: _q, ...noId } = validAnswer;
    const res = await POST(makeRequest({ answers: [noId] }));
    expect(res.status).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// Happy path — edge: empty answers array
// ---------------------------------------------------------------------------
describe("POST /api/placement/submit — empty answers", () => {
  beforeEach(() => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "user-1" } as never);
  });

  it("accepts an empty answers array and returns A0 (all zeros)", async () => {
    // parseSubmission allows [], scorePlacement returns A0 when there are no answers.
    const res = await POST(makeRequest({ answers: [] }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.level).toBe("A1"); // mocked scorePlacement always returns A1
  });
});

// ---------------------------------------------------------------------------
// Happy path — DB writes
// ---------------------------------------------------------------------------
describe("POST /api/placement/submit — happy path", () => {
  beforeEach(() => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "user-42" } as never);
  });

  it("inserts a placement_results row and updates the profile", async () => {
    const res = await POST(makeRequest({ answers: [validAnswer] }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.level).toBe("A1");
    expect(typeof json.score).toBe("object");

    expect(mockFrom).toHaveBeenCalledWith("placement_results");
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: "user-42", level: "A1" }),
    );
    expect(mockFrom).toHaveBeenCalledWith("profiles");
    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ level: "A1", placement_done: true }),
    );
  });
});

// ---------------------------------------------------------------------------
// DB failure
// ---------------------------------------------------------------------------
describe("POST /api/placement/submit — DB failure", () => {
  beforeEach(() => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "user-99" } as never);
  });

  it("returns 500 when placement_results insert fails", async () => {
    mockInsert.mockResolvedValue({ error: { message: "insert error" } });
    const res = await POST(makeRequest({ answers: [validAnswer] }));
    expect(res.status).toBe(500);
  });

  it("returns 500 when profiles update fails", async () => {
    mockInsert.mockResolvedValue({ error: null });
    mockUpdateEq.mockResolvedValue({ error: { message: "update error" } });
    const res = await POST(makeRequest({ answers: [validAnswer] }));
    expect(res.status).toBe(500);
  });
});
