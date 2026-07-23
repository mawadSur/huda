// Tests for src/app/auth/signout/route.ts.
// The route signs out and always redirects to "/", whether via POST or GET.
// Supabase errors (already signed out, unconfigured) must not crash it.

import { describe, it, expect, vi, beforeEach } from "vitest";

const mockSignOut = vi.fn();

vi.mock("@/lib/supabase-server", () => ({
  createServerSupabase: async () => ({ auth: { signOut: mockSignOut } }),
}));

import { POST, GET } from "@/app/auth/signout/route";
import type { NextRequest } from "next/server";

function makeRequest(method: "POST" | "GET"): NextRequest {
  return new Request(`http://localhost/auth/signout`, { method }) as NextRequest;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockSignOut.mockResolvedValue({});
});

// ---------------------------------------------------------------------------
// POST
// ---------------------------------------------------------------------------
describe("POST /auth/signout", () => {
  it("calls signOut and redirects to / with 303", async () => {
    const res = await POST(makeRequest("POST"));
    expect(mockSignOut).toHaveBeenCalledOnce();
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toMatch(/\/$/);
  });

  it("still redirects when signOut throws (already signed out)", async () => {
    mockSignOut.mockRejectedValue(new Error("already signed out"));
    const res = await POST(makeRequest("POST"));
    expect(res.status).toBe(303);
  });
});

// ---------------------------------------------------------------------------
// GET (convenience link)
// ---------------------------------------------------------------------------
describe("GET /auth/signout", () => {
  it("calls signOut and redirects to / with 303", async () => {
    const res = await GET(makeRequest("GET"));
    expect(mockSignOut).toHaveBeenCalledOnce();
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toMatch(/\/$/);
  });

  it("still redirects when signOut throws", async () => {
    mockSignOut.mockRejectedValue(new Error("network error"));
    const res = await GET(makeRequest("GET"));
    expect(res.status).toBe(303);
  });
});
