import { describe, it, expect } from "vitest";
import {
  LESSONS,
  UNITS,
  getLesson,
  lessonsForUnit,
  orderedLessons,
  lessonsForSkill,
  nextLesson,
  startingLessonForLevel,
} from "@/lib/curriculum";
import { starsForScore, type Level } from "@/lib/types";

describe("curriculum integrity", () => {
  it("has unique lesson ids", () => {
    const ids = LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has strictly increasing orders (no gaps, no dupes)", () => {
    const orders = orderedLessons().map((l) => l.order);
    for (let i = 1; i < orders.length; i++) {
      expect(orders[i]).toBeGreaterThan(orders[i - 1]);
    }
  });

  it("references only units that exist", () => {
    const unitIds = new Set(UNITS.map((u) => u.id));
    for (const lesson of LESSONS) {
      expect(unitIds.has(lesson.unit)).toBe(true);
    }
  });

  it("every unit has at least one lesson", () => {
    for (const unit of UNITS) {
      expect(lessonsForUnit(unit.id).length).toBeGreaterThan(0);
    }
  });
});

describe("getLesson", () => {
  it("returns a known lesson", () => {
    expect(getLesson("alphabet-1")?.id).toBe("alphabet-1");
  });

  it("returns undefined for an unknown id", () => {
    expect(getLesson("nope-999")).toBeUndefined();
  });
});

describe("lessonsForSkill", () => {
  it("returns only lessons of that skill, in order", () => {
    const vocab = lessonsForSkill("vocab");
    expect(vocab.length).toBeGreaterThan(0);
    expect(vocab.every((l) => l.skill === "vocab")).toBe(true);
    const orders = vocab.map((l) => l.order);
    expect([...orders].sort((a, b) => a - b)).toEqual(orders);
  });
});

describe("nextLesson", () => {
  it("returns the next lesson in curriculum order", () => {
    const ordered = orderedLessons();
    expect(nextLesson(ordered[0].id)?.id).toBe(ordered[1].id);
  });

  it("returns undefined past the last lesson", () => {
    const ordered = orderedLessons();
    expect(nextLesson(ordered[ordered.length - 1].id)).toBeUndefined();
  });

  it("returns undefined for an unknown id", () => {
    expect(nextLesson("nope-999")).toBeUndefined();
  });
});

describe("startingLessonForLevel", () => {
  it("returns the first lesson at or matching each level", () => {
    const levels: Level[] = ["A0", "A1", "A2", "B1"];
    for (const level of levels) {
      const id = startingLessonForLevel(level);
      const lesson = getLesson(id);
      expect(lesson).toBeDefined();
      expect(lesson?.level).toBe(level);
      // Must be the FIRST lesson at that level by order.
      const firstAtLevel = orderedLessons().find((l) => l.level === level);
      expect(id).toBe(firstAtLevel?.id);
    }
  });
});

describe("lessonsForUnit edge cases", () => {
  it("returns an empty array for a non-existent unit id", () => {
    expect(lessonsForUnit(9999)).toEqual([]);
  });
});

describe("lessonsForSkill edge cases", () => {
  it("returns an empty array for an unrecognised skill", () => {
    // @ts-expect-error intentional bad skill
    expect(lessonsForSkill("writing")).toEqual([]);
  });
});

describe("starsForScore boundaries", () => {
  it("scores stars at the documented thresholds", () => {
    expect(starsForScore(90)).toBe(3);
    expect(starsForScore(89)).toBe(2);
    expect(starsForScore(70)).toBe(2);
    expect(starsForScore(69)).toBe(1);
    expect(starsForScore(1)).toBe(1);
    expect(starsForScore(0)).toBe(0);
    expect(starsForScore(100)).toBe(3);
  });

  it("returns 3 for scores above 100 (over-perfect, should not crash)", () => {
    expect(starsForScore(110)).toBe(3);
  });

  it("returns 0 for negative scores", () => {
    expect(starsForScore(-1)).toBe(0);
  });

  it("returns 0 for NaN (all comparisons with NaN are false)", () => {
    expect(starsForScore(NaN)).toBe(0);
  });
});

describe("startingLessonForLevel — fallback", () => {
  it("falls back to alphabet-1 for a level with no matching lesson", () => {
    // "C1" is not in the curriculum — the implementation returns the first lesson.
    // @ts-expect-error intentional out-of-range level
    expect(startingLessonForLevel("C1")).toBe("alphabet-1");
  });
});
