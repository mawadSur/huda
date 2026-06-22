// Tests for generatePlacementTest (src/lib/generators/placement-gen.ts).
// We mock the AI layer (generateArray) and the cache (getCached/setCached)
// so no network calls are made. The tests verify:
//   - cache hit → returns without calling AI
//   - cache miss → calls AI, validates, dedupes, caches when ≥ 6 valid
//   - malformed model output → invalid items dropped, short test still returned
//   - duplicate question ids → deduped (first wins)

import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockGetCached, mockSetCached } = vi.hoisted(() => {
  const mockGetCached = vi.fn();
  const mockSetCached = vi.fn();
  return { mockGetCached, mockSetCached };
});

vi.mock("@/lib/content-cache", () => ({
  getCached: mockGetCached,
  setCached: mockSetCached,
}));

const { mockGenerateArray } = vi.hoisted(() => ({
  mockGenerateArray: vi.fn(),
}));

vi.mock("@/lib/ai", () => ({
  generateArray: mockGenerateArray,
}));

import { generatePlacementTest } from "@/lib/generators/placement-gen";

// A factory for a valid raw placement question as the model would return it.
function validQuestion(overrides: Record<string, unknown> = {}) {
  return {
    id: `q-${Math.random().toString(36).slice(2)}`,
    skill: "vocab",
    level: "A1",
    prompt: "What does كِتَاب mean?",
    arabic: "كِتَاب",
    choices: ["book", "pen", "door", "table"],
    answerIndex: 0,
    ...overrides,
  };
}

function nineValidQuestions() {
  return [
    validQuestion({ skill: "alphabet", level: "A0", id: "alph-a0" }),
    validQuestion({ skill: "alphabet", level: "A1", id: "alph-a1" }),
    validQuestion({ skill: "alphabet", level: "A2", id: "alph-a2" }),
    validQuestion({ skill: "vocab", level: "A0", id: "voc-a0" }),
    validQuestion({ skill: "vocab", level: "A1", id: "voc-a1" }),
    validQuestion({ skill: "vocab", level: "A2", id: "voc-a2" }),
    validQuestion({ skill: "grammar", level: "A0", id: "gram-a0" }),
    validQuestion({ skill: "grammar", level: "A1", id: "gram-a1" }),
    validQuestion({ skill: "grammar", level: "B1", id: "gram-b1" }),
  ];
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetCached.mockResolvedValue(null);
  mockSetCached.mockResolvedValue(undefined);
});

// ---------------------------------------------------------------------------
// Cache hit
// ---------------------------------------------------------------------------
describe("generatePlacementTest — cache hit", () => {
  it("returns cached result without calling the AI", async () => {
    const cachedTest = { questions: nineValidQuestions() };
    mockGetCached.mockResolvedValue(cachedTest);

    const result = await generatePlacementTest("msa");
    expect(result).toBe(cachedTest);
    expect(mockGenerateArray).not.toHaveBeenCalled();
  });

  it("ignores a cached result with empty questions array (generates fresh)", async () => {
    mockGetCached.mockResolvedValue({ questions: [] });
    mockGenerateArray.mockResolvedValue(nineValidQuestions());

    const result = await generatePlacementTest("msa");
    expect(mockGenerateArray).toHaveBeenCalledOnce();
    expect(result.questions.length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Cache miss — happy path
// ---------------------------------------------------------------------------
describe("generatePlacementTest — cache miss, valid model output", () => {
  it("generates, caches (≥ 6 questions), and returns the test", async () => {
    const qs = nineValidQuestions();
    mockGenerateArray.mockResolvedValue(qs);

    const result = await generatePlacementTest("egyptian");
    expect(result.questions).toHaveLength(9);
    expect(mockSetCached).toHaveBeenCalledOnce();
    expect(mockSetCached).toHaveBeenCalledWith("placement:egyptian", result);
  });

  it("passes the variety in the cache key", async () => {
    mockGenerateArray.mockResolvedValue(nineValidQuestions());
    await generatePlacementTest("levantine");
    expect(mockGetCached).toHaveBeenCalledWith("placement:levantine");
  });
});

// ---------------------------------------------------------------------------
// Question normalization
// ---------------------------------------------------------------------------
describe("generatePlacementTest — question normalization", () => {
  it("drops questions with an invalid skill and still returns remaining", async () => {
    const qs = [
      ...nineValidQuestions(),
      validQuestion({ skill: "writing", id: "bad-skill" }),
    ];
    mockGenerateArray.mockResolvedValue(qs);
    const result = await generatePlacementTest("msa");
    expect(result.questions.every((q) => ["alphabet", "vocab", "grammar"].includes(q.skill))).toBe(true);
  });

  it("drops questions with an invalid level", async () => {
    const qs = [
      ...nineValidQuestions().slice(0, 8),
      validQuestion({ level: "C2", id: "bad-level" }),
    ];
    mockGenerateArray.mockResolvedValue(qs);
    const result = await generatePlacementTest("msa");
    expect(result.questions.every((q) => ["A0", "A1", "A2", "B1"].includes(q.level))).toBe(true);
  });

  it("drops questions with fewer than 4 choices", async () => {
    const qs = nineValidQuestions();
    qs[0] = { ...qs[0], choices: ["only", "three", "choices"] };
    mockGenerateArray.mockResolvedValue(qs);
    const result = await generatePlacementTest("msa");
    expect(result.questions.length).toBe(8);
  });

  it("drops questions with an out-of-range answerIndex", async () => {
    const qs = nineValidQuestions();
    qs[0] = { ...qs[0], answerIndex: 5 };
    mockGenerateArray.mockResolvedValue(qs);
    const result = await generatePlacementTest("msa");
    expect(result.questions.length).toBe(8);
  });

  it("drops questions with an empty prompt", async () => {
    const qs = nineValidQuestions();
    qs[0] = { ...qs[0], prompt: "   " };
    mockGenerateArray.mockResolvedValue(qs);
    const result = await generatePlacementTest("msa");
    expect(result.questions.length).toBe(8);
  });

  it("auto-generates an id when the model omits it", async () => {
    const qs = nineValidQuestions();
    const { id: _id, ...noId } = qs[0];
    qs[0] = noId as ReturnType<typeof validQuestion>;
    mockGenerateArray.mockResolvedValue(qs);
    const result = await generatePlacementTest("msa");
    expect(result.questions[0].id).toBeTruthy();
  });

  it("deduplicates questions with the same id (keeps first)", async () => {
    const qs = nineValidQuestions();
    qs.push({ ...validQuestion({ id: qs[0].id }) }); // duplicate id
    mockGenerateArray.mockResolvedValue(qs);
    const result = await generatePlacementTest("msa");
    const ids = result.questions.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(result.questions.length).toBe(9); // 9 unique ids (duplicate dropped)
  });
});

// ---------------------------------------------------------------------------
// Short test (< 6 valid) — returned but not cached
// ---------------------------------------------------------------------------
describe("generatePlacementTest — fewer than 6 valid questions", () => {
  it("returns the short test without caching", async () => {
    const shortList = nineValidQuestions().slice(0, 4);
    mockGenerateArray.mockResolvedValue(shortList);
    const result = await generatePlacementTest("gulf");
    expect(result.questions.length).toBe(4);
    expect(mockSetCached).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// AI failure propagates
// ---------------------------------------------------------------------------
describe("generatePlacementTest — AI failure", () => {
  it("propagates the error from generateArray", async () => {
    mockGenerateArray.mockRejectedValue(new Error("AI timeout"));
    await expect(generatePlacementTest("msa")).rejects.toThrow("AI timeout");
  });
});
