// Tests for src/lib/auth.ts — server-side auth helpers.
// getOptionalUser, requireUser, getProfile, requireProfile, requireReadyProfile.
// We mock createServerSupabase and next/navigation's redirect.

import { describe, it, expect, vi, beforeEach } from "vitest";

const mockGetUser = vi.fn();
const mockMaybySingle = vi.fn();
const mockEq = vi.fn(() => ({ maybeSingle: mockMaybySingle }));
const mockSelect = vi.fn(() => ({ eq: mockEq }));
const mockFrom = vi.fn(() => ({ select: mockSelect }));

vi.mock("@/lib/supabase-server", () => ({
  createServerSupabase: async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error(`NEXT_REDIRECT:${url}`), { digest: `NEXT_REDIRECT:${url}` });
  }),
}));

import {
  getOptionalUser,
  requireUser,
  getProfile,
  requireProfile,
  requireReadyProfile,
} from "@/lib/auth";

const USER_STUB = { id: "user-1", email: "test@example.com" };
const PROFILE_STUB = {
  id: "user-1",
  variety: "msa",
  onboarded: true,
  placement_done: true,
  display_name: "Ali",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetUser.mockResolvedValue({ data: { user: USER_STUB }, error: null });
  mockMaybySingle.mockResolvedValue({ data: PROFILE_STUB, error: null });
});

// ---------------------------------------------------------------------------
// getOptionalUser
// ---------------------------------------------------------------------------
describe("getOptionalUser", () => {
  it("returns the user when authenticated", async () => {
    const user = await getOptionalUser();
    expect(user?.id).toBe("user-1");
  });

  it("returns null when Supabase returns an error", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: { message: "invalid token" } });
    const user = await getOptionalUser();
    expect(user).toBeNull();
  });

  it("returns null when data.user is null (no active session)", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    const user = await getOptionalUser();
    expect(user).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// requireUser
// ---------------------------------------------------------------------------
describe("requireUser", () => {
  it("returns the user when authenticated", async () => {
    const user = await requireUser();
    expect(user.id).toBe("user-1");
  });

  it("redirects to /login when not authenticated", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireUser()).rejects.toThrow(/NEXT_REDIRECT:\/login/);
  });
});

// ---------------------------------------------------------------------------
// getProfile
// ---------------------------------------------------------------------------
describe("getProfile", () => {
  it("returns the profile for a given userId", async () => {
    const profile = await getProfile("user-1");
    expect(profile?.id).toBe("user-1");
    expect(mockFrom).toHaveBeenCalledWith("profiles");
    expect(mockEq).toHaveBeenCalledWith("id", "user-1");
  });

  it("returns null when the profile row does not exist (data is null)", async () => {
    mockMaybySingle.mockResolvedValue({ data: null, error: null });
    const profile = await getProfile("unknown-user");
    expect(profile).toBeNull();
  });

  it("returns null when Supabase returns an error", async () => {
    mockMaybySingle.mockResolvedValue({ data: null, error: { message: "db error" } });
    const profile = await getProfile("user-1");
    expect(profile).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// requireProfile
// ---------------------------------------------------------------------------
describe("requireProfile", () => {
  it("returns { user, profile } when both exist", async () => {
    const ctx = await requireProfile();
    expect(ctx.user.id).toBe("user-1");
    expect(ctx.profile.variety).toBe("msa");
  });

  it("redirects to /login when user is not authenticated", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireProfile()).rejects.toThrow(/NEXT_REDIRECT:\/login/);
  });

  it("redirects to /onboarding when the profile row does not exist", async () => {
    mockMaybySingle.mockResolvedValue({ data: null, error: null });
    await expect(requireProfile()).rejects.toThrow(/NEXT_REDIRECT:\/onboarding/);
  });
});

// ---------------------------------------------------------------------------
// requireReadyProfile
// ---------------------------------------------------------------------------
describe("requireReadyProfile", () => {
  it("returns the context when user is fully onboarded and placed", async () => {
    const ctx = await requireReadyProfile();
    expect(ctx.user.id).toBe("user-1");
    expect(ctx.profile.placement_done).toBe(true);
  });

  it("redirects to /onboarding when onboarded=false", async () => {
    mockMaybySingle.mockResolvedValue({
      data: { ...PROFILE_STUB, onboarded: false },
      error: null,
    });
    await expect(requireReadyProfile()).rejects.toThrow(/NEXT_REDIRECT:\/onboarding/);
  });

  it("redirects to /placement when placement_done=false", async () => {
    mockMaybySingle.mockResolvedValue({
      data: { ...PROFILE_STUB, placement_done: false },
      error: null,
    });
    await expect(requireReadyProfile()).rejects.toThrow(/NEXT_REDIRECT:\/placement/);
  });

  it("redirects to /login when user is not authenticated", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireReadyProfile()).rejects.toThrow(/NEXT_REDIRECT:\/login/);
  });
});
