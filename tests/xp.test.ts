import { describe, it, expect, vi, afterEach } from "vitest";
import { computeStreak, isYesterday, todayUTC } from "@/lib/xp";

describe("todayUTC", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns a YYYY-MM-DD string", () => {
    const today = todayUTC();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("uses the UTC date (not local)", () => {
    // Fixed instant: 2026-06-21T03:00:00Z
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-21T03:00:00.000Z"));
    expect(todayUTC()).toBe("2026-06-21");
  });
});

describe("isYesterday", () => {
  it("is true for exactly one day earlier", () => {
    expect(isYesterday("2026-06-20", "2026-06-21")).toBe(true);
  });

  it("crosses month boundaries", () => {
    expect(isYesterday("2026-01-31", "2026-02-01")).toBe(true);
  });

  it("crosses year boundaries", () => {
    expect(isYesterday("2025-12-31", "2026-01-01")).toBe(true);
  });

  it("is false for the same day", () => {
    expect(isYesterday("2026-06-21", "2026-06-21")).toBe(false);
  });

  it("is false for a two-day gap", () => {
    expect(isYesterday("2026-06-19", "2026-06-21")).toBe(false);
  });

  it("is false for malformed input", () => {
    expect(isYesterday("not-a-date", "2026-06-21")).toBe(false);
  });
});

describe("computeStreak", () => {
  it("keeps the streak unchanged on the same day", () => {
    expect(computeStreak("2026-06-21", "2026-06-21", 5)).toBe(5);
  });

  it("never reports below 1 on the same day", () => {
    expect(computeStreak("2026-06-21", "2026-06-21", 0)).toBe(1);
  });

  it("increments on a consecutive day", () => {
    expect(computeStreak("2026-06-20", "2026-06-21", 5)).toBe(6);
  });

  it("starts a streak from a consecutive day with zero prior streak", () => {
    expect(computeStreak("2026-06-20", "2026-06-21", 0)).toBe(1);
  });

  it("resets to 1 after a gap", () => {
    expect(computeStreak("2026-06-18", "2026-06-21", 9)).toBe(1);
  });

  it("resets to 1 when lastActiveDate is null", () => {
    expect(computeStreak(null, "2026-06-21", 9)).toBe(1);
  });

  it("resets to 1 for malformed lastActiveDate", () => {
    expect(computeStreak("garbage", "2026-06-21", 9)).toBe(1);
  });

  it("resets to 1 when the last active date is in the future", () => {
    expect(computeStreak("2026-06-22", "2026-06-21", 9)).toBe(1);
  });

  it("extends a streak across a month boundary", () => {
    expect(computeStreak("2026-01-31", "2026-02-01", 3)).toBe(4);
  });

  it("clamps a negative currentStreak to 1 on the same day", () => {
    // Math.max(currentStreak, 1) guards against corrupt DB values.
    expect(computeStreak("2026-06-21", "2026-06-21", -5)).toBe(1);
  });

  it("resets to 1 when today itself is malformed", () => {
    // Both dates NaN → returns 1 (not an error).
    expect(computeStreak("2026-06-20", "not-a-date", 5)).toBe(1);
  });
});

describe("isYesterday — additional edge cases", () => {
  it("is false when prev is an empty string", () => {
    expect(isYesterday("", "2026-06-21")).toBe(false);
  });

  it("is false when today is an empty string", () => {
    expect(isYesterday("2026-06-20", "")).toBe(false);
  });

  it("is false when prev is after today (future)", () => {
    expect(isYesterday("2026-06-22", "2026-06-21")).toBe(false);
  });
});
