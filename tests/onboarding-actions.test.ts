// Tests for completeOnboarding (src/app/onboarding/actions.ts).
// On success it calls redirect("/placement") which throws a special
// Next.js NEXT_REDIRECT error — we catch that to verify success.
// On failure it returns { error: string }.

import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUpdateEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockUpdateEq }));
const mockFrom = vi.fn(() => ({ update: mockUpdate }));
const mockGetUser = vi.fn();

vi.mock("@/lib/supabase-server", () => ({
  createServerSupabase: async () => ({
    from: mockFrom,
    auth: { getUser: mockGetUser },
  }),
}));

// next/navigation's redirect throws — intercept it so tests don't crash.
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error(`NEXT_REDIRECT:${url}`), { digest: `NEXT_REDIRECT:${url}` });
  }),
}));

import { completeOnboarding } from "@/app/onboarding/actions";

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
  mockUpdateEq.mockResolvedValue({ error: null });
});

// ---------------------------------------------------------------------------
// Variety validation
// ---------------------------------------------------------------------------
describe("completeOnboarding — variety validation", () => {
  it("returns error for an unrecognised variety", async () => {
    const result = await completeOnboarding({ variety: "klingon", displayName: "Ali" });
    expect(result.error).toMatch(/variety/i);
  });

  it("returns error when variety is empty", async () => {
    const result = await completeOnboarding({ variety: "", displayName: "Ali" });
    expect(result.error).toMatch(/variety/i);
  });

  it("accepts all valid variety ids without error", async () => {
    for (const variety of ["msa", "egyptian", "levantine", "gulf"]) {
      mockUpdateEq.mockResolvedValue({ error: null });
      await expect(
        completeOnboarding({ variety, displayName: "Ali" }),
      ).rejects.toThrow(/NEXT_REDIRECT/);
    }
  });
});

// ---------------------------------------------------------------------------
// displayName validation
// ---------------------------------------------------------------------------
describe("completeOnboarding — displayName validation", () => {
  it("returns error when displayName is too short (< 2 chars after trim)", async () => {
    const result = await completeOnboarding({ variety: "msa", displayName: "A" });
    expect(result.error).toMatch(/name/i);
  });

  it("returns error when displayName is whitespace-only", async () => {
    const result = await completeOnboarding({ variety: "msa", displayName: "   " });
    expect(result.error).toMatch(/name/i);
  });

  it("returns error when displayName exceeds 60 characters", async () => {
    const long = "A".repeat(61);
    const result = await completeOnboarding({ variety: "msa", displayName: long });
    expect(result.error).toMatch(/name/i);
  });

  it("accepts a 2-character name after trim", async () => {
    await expect(
      completeOnboarding({ variety: "msa", displayName: "  Li  " }),
    ).rejects.toThrow(/NEXT_REDIRECT/);
  });

  it("accepts exactly 60 characters", async () => {
    const max = "A".repeat(60);
    await expect(
      completeOnboarding({ variety: "msa", displayName: max }),
    ).rejects.toThrow(/NEXT_REDIRECT/);
  });
});

// ---------------------------------------------------------------------------
// Auth — unauthenticated user
// ---------------------------------------------------------------------------
describe("completeOnboarding — auth guard", () => {
  it("redirects to /login when no user is returned", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(
      completeOnboarding({ variety: "msa", displayName: "Ali" }),
    ).rejects.toThrow(/NEXT_REDIRECT:\/login/);
  });

  it("redirects to /login on Supabase auth error", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: { message: "auth error" } });
    await expect(
      completeOnboarding({ variety: "msa", displayName: "Ali" }),
    ).rejects.toThrow(/NEXT_REDIRECT:\/login/);
  });
});

// ---------------------------------------------------------------------------
// DB failure
// ---------------------------------------------------------------------------
describe("completeOnboarding — DB update failure", () => {
  it("returns error when the profiles update fails", async () => {
    mockUpdateEq.mockResolvedValue({ error: { message: "DB write failed" } });
    const result = await completeOnboarding({ variety: "msa", displayName: "Ali" });
    expect(result.error).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Happy path
// ---------------------------------------------------------------------------
describe("completeOnboarding — happy path", () => {
  it("updates the profile with variety, displayName, onboarded=true then redirects to /placement", async () => {
    await expect(
      completeOnboarding({ variety: "egyptian", displayName: "  Nour  " }),
    ).rejects.toThrow(/NEXT_REDIRECT:\/placement/);

    expect(mockUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        variety: "egyptian",
        display_name: "Nour",
        onboarded: true,
      }),
    );
    expect(mockUpdateEq).toHaveBeenCalledWith("id", "user-1");
  });
});
