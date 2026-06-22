// allowAiRequest wraps Upstash Redis. When Redis is not configured it must
// return true (fail-open). When it is configured we mock the Ratelimit/Redis
// constructors so no network is touched. A Redis error must also fail-open.

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---- env mock — toggled per test via vi.doMock + vi.resetModules ----------
beforeEach(() => {
  vi.resetModules();
});

// ---------------------------------------------------------------------------
// Redis NOT configured
// ---------------------------------------------------------------------------
describe("allowAiRequest — Redis not configured", () => {
  it("returns true without hitting any limiter", async () => {
    vi.doMock("@/lib/env", () => ({
      redisConfigured: false,
      requireRedisEnv: () => { throw new Error("should not be called"); },
    }));
    const { allowAiRequest } = await import("@/lib/ratelimit");
    expect(await allowAiRequest("user-abc")).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Redis configured — allowed
// ---------------------------------------------------------------------------
describe("allowAiRequest — Redis configured, request allowed", () => {
  it("returns true when the limiter succeeds", async () => {
    const mockLimit = vi.fn().mockResolvedValue({ success: true });
    vi.doMock("@upstash/ratelimit", () => ({
      Ratelimit: Object.assign(
        class {
          limit = mockLimit;
          static slidingWindow() { return {}; }
        },
        { slidingWindow: () => ({}) },
      ),
    }));
    vi.doMock("@upstash/redis", () => ({
      Redis: class {},
    }));
    vi.doMock("@/lib/env", () => ({
      redisConfigured: true,
      requireRedisEnv: () => ({ url: "https://r.upstash.io", token: "tok" }),
    }));

    const { allowAiRequest } = await import("@/lib/ratelimit");
    expect(await allowAiRequest("user-123")).toBe(true);
    expect(mockLimit).toHaveBeenCalledWith("user-123");
  });
});

// ---------------------------------------------------------------------------
// Redis configured — rate limited
// ---------------------------------------------------------------------------
describe("allowAiRequest — Redis configured, request denied", () => {
  it("returns false when the limiter says no", async () => {
    const mockLimit = vi.fn().mockResolvedValue({ success: false });
    vi.doMock("@upstash/ratelimit", () => ({
      Ratelimit: Object.assign(
        class {
          limit = mockLimit;
          static slidingWindow() { return {}; }
        },
        { slidingWindow: () => ({}) },
      ),
    }));
    vi.doMock("@upstash/redis", () => ({
      Redis: class {},
    }));
    vi.doMock("@/lib/env", () => ({
      redisConfigured: true,
      requireRedisEnv: () => ({ url: "https://r.upstash.io", token: "tok" }),
    }));

    const { allowAiRequest } = await import("@/lib/ratelimit");
    expect(await allowAiRequest("user-123")).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Redis throws — fail-open
// ---------------------------------------------------------------------------
describe("allowAiRequest — Redis throws", () => {
  it("returns true (fail-open) when the limiter throws unexpectedly", async () => {
    const mockLimit = vi.fn().mockRejectedValue(new Error("Redis timeout"));
    vi.doMock("@upstash/ratelimit", () => ({
      Ratelimit: Object.assign(
        class {
          limit = mockLimit;
          static slidingWindow() { return {}; }
        },
        { slidingWindow: () => ({}) },
      ),
    }));
    vi.doMock("@upstash/redis", () => ({
      Redis: class {},
    }));
    vi.doMock("@/lib/env", () => ({
      redisConfigured: true,
      requireRedisEnv: () => ({ url: "https://r.upstash.io", token: "tok" }),
    }));

    const { allowAiRequest } = await import("@/lib/ratelimit");
    expect(await allowAiRequest("user-boom")).toBe(true);
  });
});
