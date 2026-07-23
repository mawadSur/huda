// Tests for GET /api/lessons/[lessonId] (src/app/api/lessons/[lessonId]/route.ts).
// Covers auth guard, lesson-not-found, AI-not-configured, rate-limit, profile
// variety defaulting, happy path, and generator failure.

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth", () => ({
  getOptionalUser: vi.fn(),
  getProfile: vi.fn(),
}));

vi.mock("@/lib/curriculum", () => ({
  getLesson: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  anthropicConfigured: true,
}));

vi.mock("@/lib/ratelimit", () => ({
  allowAiRequest: vi.fn(),
}));

vi.mock("@/lib/generators/lesson-gen", () => ({
  generateLesson: vi.fn(),
}));

import { GET } from "@/app/api/lessons/[lessonId]/route";
import { getOptionalUser, getProfile } from "@/lib/auth";
import { getLesson } from "@/lib/curriculum";
import * as envModule from "@/lib/env";
import { allowAiRequest } from "@/lib/ratelimit";
import { generateLesson } from "@/lib/generators/lesson-gen";

const LESSON_STUB = { id: "alphabet-1", title: "First Letters", skill: "alphabet", level: "A0" };
const CONTENT_STUB = { lessonId: "alphabet-1", variety: "msa", title: "First Letters", intro: "...", questions: [] };

function makeCtx(lessonId: string) {
  return { params: Promise.resolve({ lessonId }) };
}

const REQ = new Request("http://localhost/api/lessons/alphabet-1");

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
  vi.mocked(getLesson).mockReturnValue(LESSON_STUB as never);
  vi.mocked(allowAiRequest).mockResolvedValue(true);
  vi.mocked(getProfile).mockResolvedValue({ variety: "msa" } as never);
  vi.mocked(generateLesson).mockResolvedValue(CONTENT_STUB as never);
  // Reset the module-level flag to its default (configured).
  Object.defineProperty(envModule, "anthropicConfigured", { value: true, writable: true });
});

// ---------------------------------------------------------------------------
// Auth guard
// ---------------------------------------------------------------------------
describe("GET /api/lessons/[lessonId] — auth", () => {
  it("returns 401 when user is not authenticated", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue(null);
    const res = await GET(REQ, makeCtx("alphabet-1"));
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/authenticated/i);
  });
});

// ---------------------------------------------------------------------------
// Lesson lookup
// ---------------------------------------------------------------------------
describe("GET /api/lessons/[lessonId] — lesson lookup", () => {
  it("returns 404 for an unknown lessonId", async () => {
    vi.mocked(getLesson).mockReturnValue(undefined);
    const res = await GET(REQ, makeCtx("does-not-exist"));
    expect(res.status).toBe(404);
    expect((await res.json()).error).toMatch(/not found/i);
  });
});

// ---------------------------------------------------------------------------
// AI not configured
// ---------------------------------------------------------------------------
describe("GET /api/lessons/[lessonId] — AI not configured", () => {
  it("returns 503 when anthropicConfigured is false", async () => {
    Object.defineProperty(envModule, "anthropicConfigured", { value: false, writable: true });
    const res = await GET(REQ, makeCtx("alphabet-1"));
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/unavailable/i);
  });
});

// ---------------------------------------------------------------------------
// Rate limit
// ---------------------------------------------------------------------------
describe("GET /api/lessons/[lessonId] — rate limit", () => {
  it("returns 429 when the rate limit is exceeded", async () => {
    vi.mocked(allowAiRequest).mockResolvedValue(false);
    const res = await GET(REQ, makeCtx("alphabet-1"));
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/too many/i);
  });

  it("passes the user id to allowAiRequest", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "user-xyz" } as never);
    await GET(REQ, makeCtx("alphabet-1"));
    expect(allowAiRequest).toHaveBeenCalledWith("user-xyz");
  });
});

// ---------------------------------------------------------------------------
// Variety defaulting
// ---------------------------------------------------------------------------
describe("GET /api/lessons/[lessonId] — variety", () => {
  it("defaults variety to 'msa' when profile is null", async () => {
    vi.mocked(getProfile).mockResolvedValue(null);
    await GET(REQ, makeCtx("alphabet-1"));
    expect(generateLesson).toHaveBeenCalledWith("alphabet-1", "msa");
  });

  it("uses the profile variety when set", async () => {
    vi.mocked(getProfile).mockResolvedValue({ variety: "egyptian" } as never);
    await GET(REQ, makeCtx("alphabet-1"));
    expect(generateLesson).toHaveBeenCalledWith("alphabet-1", "egyptian");
  });
});

// ---------------------------------------------------------------------------
// Happy path
// ---------------------------------------------------------------------------
describe("GET /api/lessons/[lessonId] — happy path", () => {
  it("returns 200 with LessonContent from the generator", async () => {
    const res = await GET(REQ, makeCtx("alphabet-1"));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.lessonId).toBe("alphabet-1");
  });
});

// ---------------------------------------------------------------------------
// Generator failure
// ---------------------------------------------------------------------------
describe("GET /api/lessons/[lessonId] — generator failure", () => {
  it("returns 500 when generateLesson throws", async () => {
    vi.mocked(generateLesson).mockRejectedValue(new Error("Claude timeout"));
    const res = await GET(REQ, makeCtx("alphabet-1"));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/try again/i);
  });
});
