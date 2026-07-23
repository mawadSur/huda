// Tests for POST /api/placement/generate (src/app/api/placement/generate/route.ts).
// Covers auth, AI-not-configured, rate-limit, profile variety defaulting,
// happy path, and generator failure.

import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/auth", () => ({
  getOptionalUser: vi.fn(),
  getProfile: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  anthropicConfigured: true,
}));

vi.mock("@/lib/ratelimit", () => ({
  allowAiRequest: vi.fn(),
}));

vi.mock("@/lib/generators/placement-gen", () => ({
  generatePlacementTest: vi.fn(),
}));

import { POST } from "@/app/api/placement/generate/route";
import { getOptionalUser, getProfile } from "@/lib/auth";
import * as envModule from "@/lib/env";
import { allowAiRequest } from "@/lib/ratelimit";
import { generatePlacementTest } from "@/lib/generators/placement-gen";

const TEST_STUB = { questions: [{ id: "q1", skill: "vocab", level: "A0" }] };
const REQ = new Request("http://localhost/api/placement/generate", { method: "POST" });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getOptionalUser).mockResolvedValue({ id: "u1" } as never);
  vi.mocked(allowAiRequest).mockResolvedValue(true);
  vi.mocked(getProfile).mockResolvedValue({ variety: "msa" } as never);
  vi.mocked(generatePlacementTest).mockResolvedValue(TEST_STUB as never);
  Object.defineProperty(envModule, "anthropicConfigured", { value: true, writable: true });
});

// ---------------------------------------------------------------------------
// Auth guard
// ---------------------------------------------------------------------------
describe("POST /api/placement/generate — auth", () => {
  it("returns 401 when user is not authenticated", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue(null);
    const res = await POST();
    expect(res.status).toBe(401);
    expect((await res.json()).error).toMatch(/unauthorized/i);
  });
});

// ---------------------------------------------------------------------------
// AI not configured
// ---------------------------------------------------------------------------
describe("POST /api/placement/generate — AI not configured", () => {
  it("returns 503 when anthropicConfigured is false", async () => {
    Object.defineProperty(envModule, "anthropicConfigured", { value: false, writable: true });
    const res = await POST();
    expect(res.status).toBe(503);
    expect((await res.json()).error).toMatch(/AI not configured/i);
  });
});

// ---------------------------------------------------------------------------
// Rate limit
// ---------------------------------------------------------------------------
describe("POST /api/placement/generate — rate limit", () => {
  it("returns 429 when the user is rate-limited", async () => {
    vi.mocked(allowAiRequest).mockResolvedValue(false);
    const res = await POST();
    expect(res.status).toBe(429);
    expect((await res.json()).error).toMatch(/too many/i);
  });

  it("passes the user id to allowAiRequest", async () => {
    vi.mocked(getOptionalUser).mockResolvedValue({ id: "user-abc" } as never);
    await POST();
    expect(allowAiRequest).toHaveBeenCalledWith("user-abc");
  });
});

// ---------------------------------------------------------------------------
// Variety defaulting
// ---------------------------------------------------------------------------
describe("POST /api/placement/generate — variety", () => {
  it("defaults to 'msa' when the profile is null", async () => {
    vi.mocked(getProfile).mockResolvedValue(null);
    await POST();
    expect(generatePlacementTest).toHaveBeenCalledWith("msa");
  });

  it("uses the profile variety when set", async () => {
    vi.mocked(getProfile).mockResolvedValue({ variety: "levantine" } as never);
    await POST();
    expect(generatePlacementTest).toHaveBeenCalledWith("levantine");
  });
});

// ---------------------------------------------------------------------------
// Happy path
// ---------------------------------------------------------------------------
describe("POST /api/placement/generate — happy path", () => {
  it("returns 200 with the placement test from the generator", async () => {
    const res = await POST();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.questions).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Generator failure
// ---------------------------------------------------------------------------
describe("POST /api/placement/generate — generator failure", () => {
  it("returns 500 when generatePlacementTest throws", async () => {
    vi.mocked(generatePlacementTest).mockRejectedValue(new Error("AI down"));
    const res = await POST();
    expect(res.status).toBe(500);
    expect((await res.json()).error).toMatch(/try again/i);
  });
});
