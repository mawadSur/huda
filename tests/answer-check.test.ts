// Tests for the pure game-card scoring helpers (src/lib/answer-check.ts).
// These guard the logic that decides whether a learner answered correctly,
// which in turn drives XP and stars — a regression here is otherwise silent.

import { describe, it, expect } from "vitest";
import {
  normalizeAnswer,
  checkTypeAnswer,
  checkArrangeOrder,
  isMatchPair,
} from "@/lib/answer-check";

describe("normalizeAnswer", () => {
  it("trims, lowercases, and collapses internal whitespace", () => {
    expect(normalizeAnswer("  Al   Salam ")).toBe("al salam");
  });
});

describe("checkTypeAnswer", () => {
  it("matches case- and whitespace-insensitively", () => {
    expect(checkTypeAnswer(" Bayt ", ["bayt"])).toBe(true);
    expect(checkTypeAnswer("BAYT", ["bayt"])).toBe(true);
    expect(checkTypeAnswer("bay  t", ["bay t"])).toBe(true); // collapsed whitespace
  });

  it("accepts any of several accepted answers", () => {
    expect(checkTypeAnswer("beit", ["bayt", "beit"])).toBe(true);
  });

  it("normalizes the accepted side too", () => {
    expect(checkTypeAnswer("bayt", ["  BAYT  "])).toBe(true);
  });

  it("rejects a wrong answer", () => {
    expect(checkTypeAnswer("kitab", ["bayt", "beit"])).toBe(false);
  });

  it("rejects an empty input against non-empty accepted", () => {
    expect(checkTypeAnswer("   ", ["bayt"])).toBe(false);
  });
});

describe("checkArrangeOrder", () => {
  it("is true only for an exact index-by-index match", () => {
    expect(checkArrangeOrder([2, 0, 1], [2, 0, 1])).toBe(true);
  });

  it("is false when the order differs", () => {
    expect(checkArrangeOrder([0, 1, 2], [2, 0, 1])).toBe(false);
  });

  it("is false when lengths differ", () => {
    expect(checkArrangeOrder([2, 0], [2, 0, 1])).toBe(false);
  });
});

describe("isMatchPair", () => {
  it("is true when both selections reference the same pair", () => {
    expect(isMatchPair(1, 1)).toBe(true);
  });

  it("is false for mismatched indices", () => {
    expect(isMatchPair(0, 2)).toBe(false);
  });

  it("is true at pair index 0 (boundary)", () => {
    expect(isMatchPair(0, 0)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Gap: edge cases not in the original suite
// ---------------------------------------------------------------------------
describe("checkTypeAnswer — edge cases", () => {
  it("returns false when accepted list is empty", () => {
    expect(checkTypeAnswer("bayt", [])).toBe(false);
  });
});

describe("checkArrangeOrder — edge cases", () => {
  it("returns true when both arrays are empty (trivially equal)", () => {
    expect(checkArrangeOrder([], [])).toBe(true);
  });

  it("is false when built is empty but correctOrder is not", () => {
    expect(checkArrangeOrder([], [0, 1])).toBe(false);
  });
});

describe("normalizeAnswer — edge cases", () => {
  it("returns empty string for whitespace-only input", () => {
    expect(normalizeAnswer("    ")).toBe("");
  });

  it("is a no-op on Arabic text (no Latin casing to change)", () => {
    const arabic = "بَيْت";
    expect(normalizeAnswer(arabic)).toBe(arabic);
  });
});
