// Tests for src/proxy.ts — Next.js middleware that refreshes auth sessions and
// guards protected routes.
//
// Decisions tested:
//   - Non-protected, non-auth routes are passed through immediately (no Supabase)
//   - Supabase not configured → pass through regardless of route
//   - Protected route + authenticated → response returned (allowed through)
//   - Protected route + no session → redirect to /login?next=<pathname>
//   - Auth routes (e.g. /login) + any session state → allowed through (session refresh only)

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---- Supabase SSR mock -----------------------------------------------------
const mockGetUser = vi.fn();
const mockSetAll = vi.fn();
const mockGetAll = vi.fn(() => []);

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn((_url: string, _key: string, opts: { cookies: { setAll: typeof mockSetAll } }) => {
    // Capture setAll so tests can verify cookie writes if needed.
    mockSetAll.mockImplementation(opts.cookies.setAll);
    return { auth: { getUser: mockGetUser } };
  }),
}));

// ---- env mock — toggled per describe block ---------------------------------
vi.mock("@/lib/env", () => ({
  supabaseAuthConfigured: true,
  requireAuthEnv: () => ({ url: "https://example.supabase.co", anonKey: "anon-key" }),
}));

import * as envModule from "@/lib/env";
import { proxy } from "@/proxy";
import type { NextRequest } from "next/server";

// Build a minimal NextRequest-like object pointing at `pathname`.
// `proxy` accesses `request.nextUrl.pathname` and calls `request.nextUrl.clone()`
// on redirect, so we attach a real URL object with `.clone()` shim.
function makeRequest(pathname: string): NextRequest {
  const url = `http://localhost${pathname}`;
  const req = new Request(url, { method: "GET" }) as unknown as NextRequest;
  const nextUrl = Object.assign(new URL(url), {
    clone: () => new URL(url),
  });
  Object.defineProperty(req, "nextUrl", { value: nextUrl, writable: true });
  Object.defineProperty(req, "cookies", {
    value: { getAll: () => [], set: () => {} },
    writable: true,
  });
  return req;
}

beforeEach(() => {
  vi.clearAllMocks();
  // Default: valid authenticated user.
  mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } });
  // Default: Supabase is configured.
  Object.defineProperty(envModule, "supabaseAuthConfigured", { value: true, writable: true });
});

// ---------------------------------------------------------------------------
// Static / marketing routes — bypassed entirely
// ---------------------------------------------------------------------------
describe("proxy — non-protected, non-auth routes", () => {
  it("passes through the root path without calling Supabase", async () => {
    const res = await proxy(makeRequest("/"));
    expect(res.status).toBe(200);
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("passes through /about without calling Supabase", async () => {
    const res = await proxy(makeRequest("/about"));
    expect(res.status).toBe(200);
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("passes through API routes that are not protected", async () => {
    const res = await proxy(makeRequest("/api/health"));
    expect(res.status).toBe(200);
    expect(mockGetUser).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Supabase not configured — always pass through
// ---------------------------------------------------------------------------
describe("proxy — Supabase not configured", () => {
  beforeEach(() => {
    Object.defineProperty(envModule, "supabaseAuthConfigured", { value: false, writable: true });
  });

  it("passes through a protected route without calling Supabase", async () => {
    const res = await proxy(makeRequest("/learn"));
    expect(res.status).toBe(200);
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("passes through an auth route without calling Supabase", async () => {
    const res = await proxy(makeRequest("/login"));
    expect(res.status).toBe(200);
    expect(mockGetUser).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Auth routes — session refresh, always allow through
// ---------------------------------------------------------------------------
describe("proxy — auth routes", () => {
  it("refreshes the session and allows /login for unauthenticated users", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await proxy(makeRequest("/login"));
    // No redirect — auth routes don't guard access.
    expect(res.status).toBe(200);
    expect(mockGetUser).toHaveBeenCalledOnce();
  });

  it("allows /signup even when the user is not signed in", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await proxy(makeRequest("/signup"));
    expect(res.status).toBe(200);
  });

  it("allows /auth/callback regardless of session", async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    const res = await proxy(makeRequest("/auth/callback"));
    expect(res.status).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// Protected routes — authenticated user is allowed through
// ---------------------------------------------------------------------------
describe("proxy — protected routes, authenticated", () => {
  it("allows /learn when the user is signed in", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "u1" } } });
    const res = await proxy(makeRequest("/learn"));
    expect(res.status).toBe(200);
    expect(mockGetUser).toHaveBeenCalledOnce();
  });

  it("allows /onboarding when the user is signed in", async () => {
    const res = await proxy(makeRequest("/onboarding"));
    expect(res.status).toBe(200);
  });

  it("allows /placement when the user is signed in", async () => {
    const res = await proxy(makeRequest("/placement"));
    expect(res.status).toBe(200);
  });

  it("allows /profile when the user is signed in", async () => {
    const res = await proxy(makeRequest("/profile"));
    expect(res.status).toBe(200);
  });

  it("allows /learn/alphabet-1 (nested protected path) when signed in", async () => {
    const res = await proxy(makeRequest("/learn/alphabet-1"));
    expect(res.status).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// Protected routes — no session → redirect to /login
// ---------------------------------------------------------------------------
describe("proxy — protected routes, unauthenticated", () => {
  beforeEach(() => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
  });

  it("redirects /learn to /login with next=/learn", async () => {
    const res = await proxy(makeRequest("/learn"));
    expect(res.status).toBe(307);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("/login");
    expect(location).toContain("next=%2Flearn");
  });

  it("redirects /onboarding to /login with the correct next param", async () => {
    const res = await proxy(makeRequest("/onboarding"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("next=%2Fonboarding");
  });

  it("redirects /placement to /login", async () => {
    const res = await proxy(makeRequest("/placement"));
    expect(res.status).toBe(307);
    const location = res.headers.get("location") ?? "";
    expect(location).toContain("/login");
    expect(location).toContain("next=%2Fplacement");
  });

  it("redirects /profile to /login", async () => {
    const res = await proxy(makeRequest("/profile"));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login");
  });

  it("includes the full nested path in the next param", async () => {
    const res = await proxy(makeRequest("/learn/alphabet-1"));
    expect(res.status).toBe(307);
    const location = res.headers.get("location") ?? "";
    // %2F-encoded nested path
    expect(location).toContain("next=");
    expect(decodeURIComponent(location)).toContain("/learn/alphabet-1");
  });
});
