// Tests for generateLesson (src/lib/generators/lesson-gen.ts).
// We mock generateObject and the content cache so no network is hit.
// Key concerns: cache hit, question normalization per kind (mcq, listen,
// match, arrange, type), the MIN_VALID_QUESTIONS threshold, and AI failure.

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

const { mockGenerateObject } = vi.hoisted(() => ({
  mockGenerateObject: vi.fn(),
}));

vi.mock("@/lib/ai", () => ({
  generateObject: mockGenerateObject,
}));

import { generateLesson } from "@/lib/generators/lesson-gen";

// ---------------------------------------------------------------------------
// Fixture builders for each question kind
// ---------------------------------------------------------------------------
function mcq(overrides: Record<string, unknown> = {}) {
  return {
    kind: "mcq",
    prompt: "What sound does ب make?",
    choices: ["ba", "ta", "ya", "ha"],
    answerIndex: 0,
    explanation: "ب is the letter ba.",
    ...overrides,
  };
}

function listen(overrides: Record<string, unknown> = {}) {
  return {
    kind: "listen",
    prompt: "Listen and choose the correct letter.",
    ttsText: "بَا",
    choices: ["ب", "ت", "ث", "ج"],
    answerIndex: 0,
    ...overrides,
  };
}

function matchQ(overrides: Record<string, unknown> = {}) {
  return {
    kind: "match",
    prompt: "Match each letter to its name.",
    pairs: [
      { left: "ب", right: "ba" },
      { left: "ت", right: "ta" },
      { left: "ث", right: "tha" },
    ],
    ...overrides,
  };
}

function arrange(overrides: Record<string, unknown> = {}) {
  return {
    kind: "arrange",
    prompt: "Put the words in order.",
    tokens: ["أَنَا", "طَالِب", "هُوَ"],
    correctOrder: [2, 0, 1],
    ...overrides,
  };
}

function typeQ(overrides: Record<string, unknown> = {}) {
  return {
    kind: "type",
    prompt: "Type the transliteration of بَيْت.",
    arabic: "بَيْت",
    accepted: ["bayt", "beit"],
    ...overrides,
  };
}

function eightMixedQuestions() {
  return [mcq(), mcq(), mcq(), listen(), listen(), matchQ(), arrange(), typeQ()];
}

function validRawLesson(questionOverrides: unknown[] = eightMixedQuestions()) {
  return {
    lessonId: "alphabet-1",
    title: "First Letters",
    intro: "Let's learn the first Arabic letters!",
    questions: questionOverrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetCached.mockResolvedValue(null);
  mockSetCached.mockResolvedValue(undefined);
});

const KNOWN_LESSON = "alphabet-1";
const VARIETY = "msa" as const;

// ---------------------------------------------------------------------------
// Cache hit
// ---------------------------------------------------------------------------
describe("generateLesson — cache hit", () => {
  it("returns cached content without calling AI", async () => {
    const cached = { lessonId: KNOWN_LESSON, variety: VARIETY, title: "T", intro: "I", questions: eightMixedQuestions() };
    mockGetCached.mockResolvedValue(cached);
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result).toBe(cached);
    expect(mockGenerateObject).not.toHaveBeenCalled();
  });

  it("ignores cache with too few questions and generates fresh", async () => {
    const shortCache = { lessonId: KNOWN_LESSON, variety: VARIETY, title: "T", intro: "I", questions: [mcq(), mcq()] };
    mockGetCached.mockResolvedValue(shortCache);
    mockGenerateObject.mockResolvedValue(validRawLesson());
    await generateLesson(KNOWN_LESSON, VARIETY);
    expect(mockGenerateObject).toHaveBeenCalledOnce();
  });
});

// ---------------------------------------------------------------------------
// Unknown lesson id
// ---------------------------------------------------------------------------
describe("generateLesson — unknown lesson id", () => {
  it("throws for a lesson id not in the curriculum", async () => {
    await expect(generateLesson("nope-999", VARIETY)).rejects.toThrow(/Unknown lesson/);
  });
});

// ---------------------------------------------------------------------------
// Happy path
// ---------------------------------------------------------------------------
describe("generateLesson — happy path", () => {
  it("generates, caches, and returns LessonContent", async () => {
    mockGenerateObject.mockResolvedValue(validRawLesson());
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.lessonId).toBe(KNOWN_LESSON);
    expect(result.variety).toBe(VARIETY);
    expect(result.questions.length).toBeGreaterThanOrEqual(5);
    expect(mockSetCached).toHaveBeenCalledOnce();
  });

  it("uses the lesson title as fallback when model omits title", async () => {
    const raw = { ...validRawLesson(), title: "" };
    mockGenerateObject.mockResolvedValue(raw);
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.title).toBeTruthy(); // falls back to lesson.title
  });

  it("uses the lesson subtitle as fallback when model omits intro", async () => {
    const raw = { ...validRawLesson(), intro: "   " };
    mockGenerateObject.mockResolvedValue(raw);
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.intro).toBeTruthy();
  });

  it("includes the variety in the cache key", async () => {
    mockGenerateObject.mockResolvedValue(validRawLesson());
    await generateLesson(KNOWN_LESSON, "egyptian");
    expect(mockGetCached).toHaveBeenCalledWith(`lesson:egyptian:${KNOWN_LESSON}`);
  });
});

// ---------------------------------------------------------------------------
// Question normalization — malformed items dropped
// ---------------------------------------------------------------------------
describe("generateLesson — question normalization", () => {
  it("drops mcq with fewer than 2 choices", async () => {
    const qs = [...eightMixedQuestions(), mcq({ choices: ["only-one"] })];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    const kinds = result.questions.map((q) => q.kind);
    expect(kinds.length).toBe(8); // the bad one was dropped
  });

  it("drops mcq with out-of-range answerIndex", async () => {
    const qs = [...eightMixedQuestions(), mcq({ answerIndex: 10 })];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.questions.length).toBe(8);
  });

  it("drops match question with fewer than 2 pairs", async () => {
    const qs = [...eightMixedQuestions(), matchQ({ pairs: [{ left: "ب", right: "ba" }] })];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.questions.length).toBe(8);
  });

  it("drops arrange question with empty correctOrder", async () => {
    const qs = [...eightMixedQuestions(), arrange({ correctOrder: [] })];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.questions.length).toBe(8);
  });

  it("drops type question with no accepted answers", async () => {
    const qs = [...eightMixedQuestions(), typeQ({ accepted: [] })];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.questions.length).toBe(8);
  });

  it("drops questions with an unknown kind", async () => {
    const qs = [...eightMixedQuestions(), { kind: "drag-drop", prompt: "drag" }];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.questions.length).toBe(8);
  });

  it("drops listen question with no ttsText", async () => {
    const qs = [...eightMixedQuestions(), listen({ ttsText: "" })];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.questions.length).toBe(8);
  });

  it("drops listen question with fewer than 2 choices", async () => {
    const qs = [...eightMixedQuestions(), listen({ choices: ["only"] })];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.questions.length).toBe(8);
  });

  it("drops arrange question with duplicate correctOrder indices (not a permutation)", async () => {
    // [0, 0, 1] duplicates index 0 — new Set([0,0,1]).size === 2 !== 3 tokens.
    const qs = [...eightMixedQuestions(), arrange({ tokens: ["أ", "ب", "ت"], correctOrder: [0, 0, 1] })];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.questions.length).toBe(8);
  });

  it("drops arrange question with out-of-bounds correctOrder index", async () => {
    // tokens has 3 items (indices 0-2); correctOrder [0, 1, 5] has an invalid index 5.
    const qs = [...eightMixedQuestions(), arrange({ tokens: ["أ", "ب", "ت"], correctOrder: [0, 1, 5] })];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    expect(result.questions.length).toBe(8);
  });

  it("accepts and normalizes a valid flashcard question", async () => {
    const flashcard = {
      kind: "flashcard",
      prompt: "Study this word.",
      arabic: "بَيْت",
      english: "house",
      transliteration: "bayt",
    };
    const qs = [...eightMixedQuestions(), flashcard];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    const fc = result.questions.find((q) => q.kind === "flashcard");
    expect(fc).toBeDefined();
    expect((fc as { arabic: string }).arabic).toBe("بَيْت");
  });

  it("drops flashcard with missing arabic or english", async () => {
    const noArabic = { kind: "flashcard", prompt: "Study.", arabic: "", english: "house" };
    const noEnglish = { kind: "flashcard", prompt: "Study.", arabic: "بَيْت", english: "" };
    const qs = [...eightMixedQuestions(), noArabic, noEnglish];
    mockGenerateObject.mockResolvedValue(validRawLesson(qs));
    const result = await generateLesson(KNOWN_LESSON, VARIETY);
    // Both malformed flashcards are dropped; 8 base questions survive.
    expect(result.questions.filter((q) => q.kind === "flashcard").length).toBe(0);
    expect(result.questions.length).toBe(8);
  });
});

// ---------------------------------------------------------------------------
// Too few valid questions → throws
// ---------------------------------------------------------------------------
describe("generateLesson — too few valid questions", () => {
  it("throws when the model returns fewer than 5 valid questions", async () => {
    const badRaw = validRawLesson([mcq(), mcq(), mcq()]);
    mockGenerateObject.mockResolvedValue(badRaw);
    await expect(generateLesson(KNOWN_LESSON, VARIETY)).rejects.toThrow(/valid questions/i);
    expect(mockSetCached).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// AI failure propagates
// ---------------------------------------------------------------------------
describe("generateLesson — AI failure", () => {
  it("propagates errors from generateObject", async () => {
    mockGenerateObject.mockRejectedValue(new Error("Claude unavailable"));
    await expect(generateLesson(KNOWN_LESSON, VARIETY)).rejects.toThrow("Claude unavailable");
  });
});
