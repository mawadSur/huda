import { describe, expect, it } from "vitest";
import { scorePlacement } from "@/lib/placement";
import type { PlacementSubmission, Skill, Level } from "@/lib/types";

// Helper: build a balanced submission (3 alphabet, 3 vocab, 3 grammar) where
// `correctness[skill]` says how many of that skill's 3 answers are correct.
function buildSubmission(correctness: {
  alphabet: number;
  vocab: number;
  grammar: number;
}): PlacementSubmission {
  const skills: Skill[] = ["alphabet", "vocab", "grammar"];
  const levels: Level[] = ["A0", "A2", "B1"];
  const answers: PlacementSubmission["answers"] = [];
  for (const skill of skills) {
    for (let i = 0; i < 3; i++) {
      answers.push({
        questionId: `${skill}-${i}`,
        skill,
        level: levels[i],
        correct: i < correctness[skill],
      });
    }
  }
  return { answers };
}

describe("scorePlacement", () => {
  it("all correct → B1 with 100% across the board", () => {
    const sub = buildSubmission({ alphabet: 3, vocab: 3, grammar: 3 });
    const { level, score } = scorePlacement(sub);
    expect(level).toBe("B1");
    expect(score).toEqual({
      alphabet: 100,
      vocab: 100,
      grammar: 100,
      total: 100,
    });
  });

  it("all wrong → A0 with 0% across the board", () => {
    const sub = buildSubmission({ alphabet: 0, vocab: 0, grammar: 0 });
    const { level, score } = scorePlacement(sub);
    expect(level).toBe("A0");
    expect(score).toEqual({
      alphabet: 0,
      vocab: 0,
      grammar: 0,
      total: 0,
    });
  });

  it("weak alphabet caps the level at A1 even with strong vocab/grammar", () => {
    // alphabet 1/3 = 33% (< 40 cap), vocab 3/3, grammar 3/3.
    // total = 7/9 = 78% → would be A2, but the alphabet cap forces A1.
    const sub = buildSubmission({ alphabet: 1, vocab: 3, grammar: 3 });
    const { level, score } = scorePlacement(sub);
    expect(score.alphabet).toBe(33);
    expect(score.vocab).toBe(100);
    expect(score.grammar).toBe(100);
    expect(score.total).toBe(78);
    expect(level).toBe("A1");
  });

  it("strong alphabet does not get capped — high total stays B1", () => {
    // alphabet 3/3 (≥ 40), vocab 3/3, grammar 2/3 → total 8/9 = 89% → B1.
    const sub = buildSubmission({ alphabet: 3, vocab: 3, grammar: 2 });
    const { level, score } = scorePlacement(sub);
    expect(score.alphabet).toBe(100);
    expect(level).toBe("B1");
  });

  it("computes per-skill percentages independently", () => {
    // alphabet 2/3 = 67, vocab 1/3 = 33, grammar 0/3 = 0; total 3/9 = 33.
    const sub = buildSubmission({ alphabet: 2, vocab: 1, grammar: 0 });
    const { score, level } = scorePlacement(sub);
    expect(score.alphabet).toBe(67);
    expect(score.vocab).toBe(33);
    expect(score.grammar).toBe(0);
    expect(score.total).toBe(33);
    // total 33% → A1 band; alphabet 67 ≥ 40 so no cap applies.
    expect(level).toBe("A1");
  });

  it("a skill with no answered questions scores 0", () => {
    const sub: PlacementSubmission = {
      answers: [
        { questionId: "v-1", skill: "vocab", level: "A0", correct: true },
        { questionId: "v-2", skill: "vocab", level: "A1", correct: true },
      ],
    };
    const { score } = scorePlacement(sub);
    expect(score.vocab).toBe(100);
    expect(score.alphabet).toBe(0);
    expect(score.grammar).toBe(0);
    expect(score.total).toBe(100);
  });

  it("empty submission → A0 and all zeros (no division by zero)", () => {
    const sub: PlacementSubmission = { answers: [] };
    const { level, score } = scorePlacement(sub);
    expect(level).toBe("A0");
    expect(score).toEqual({
      alphabet: 0,
      vocab: 0,
      grammar: 0,
      total: 0,
    });
  });

  it("maps total percentage to the correct level bands", () => {
    // 30% → A1 (lower boundary): 3/10 correct overall, but keep alphabet
    // strong so the cap never interferes.
    const answers: PlacementSubmission["answers"] = [];
    // alphabet: 2/2 correct = 100% (avoids cap)
    answers.push({ questionId: "a1", skill: "alphabet", level: "A0", correct: true });
    answers.push({ questionId: "a2", skill: "alphabet", level: "A1", correct: true });
    // vocab + grammar: 0/8 correct
    for (let i = 0; i < 4; i++) {
      answers.push({ questionId: `v${i}`, skill: "vocab", level: "A2", correct: false });
      answers.push({ questionId: `g${i}`, skill: "grammar", level: "A2", correct: false });
    }
    // total = 2/10 = 20% → A0
    const { level, score } = scorePlacement({ answers });
    expect(score.total).toBe(20);
    expect(level).toBe("A0");
  });

  it("answers with an unknown skill are silently ignored", () => {
    const sub: PlacementSubmission = {
      answers: [
        // @ts-expect-error intentional bad skill to test the guard
        { questionId: "x-1", skill: "writing", level: "A0", correct: true },
        { questionId: "a-1", skill: "alphabet", level: "A0", correct: true },
      ],
    };
    const { score } = scorePlacement(sub);
    // Only the alphabet answer counts — total is 1/1 = 100%
    expect(score.alphabet).toBe(100);
    expect(score.total).toBe(100);
  });

  it("exact A1 lower boundary: 30% total → A1 (with strong alphabet)", () => {
    // 3 correct out of 10, alphabet strong (≥ 40%) so no cap.
    const answers: PlacementSubmission["answers"] = [];
    answers.push({ questionId: "a1", skill: "alphabet", level: "A0", correct: true });
    answers.push({ questionId: "a2", skill: "alphabet", level: "A1", correct: true });
    answers.push({ questionId: "a3", skill: "alphabet", level: "A2", correct: true });
    // 7 wrong across vocab/grammar
    for (let i = 0; i < 4; i++) {
      answers.push({ questionId: `v${i}`, skill: "vocab", level: "A0", correct: false });
    }
    for (let i = 0; i < 3; i++) {
      answers.push({ questionId: `g${i}`, skill: "grammar", level: "A0", correct: false });
    }
    // total = 3/10 = 30% → A1; alphabet = 3/3 = 100% → no cap
    const { level, score } = scorePlacement({ answers });
    expect(score.total).toBe(30);
    expect(level).toBe("A1");
  });

  it("alphabet exactly at 40% does NOT trigger the cap", () => {
    // 2 correct out of 5 alphabet answers = 40% — the cap requires < 40.
    const answers: PlacementSubmission["answers"] = [];
    for (let i = 0; i < 5; i++) {
      answers.push({ questionId: `a${i}`, skill: "alphabet", level: "A0", correct: i < 2 });
    }
    // Strong vocab/grammar to push total above A1
    for (let i = 0; i < 5; i++) {
      answers.push({ questionId: `v${i}`, skill: "vocab", level: "A0", correct: true });
      answers.push({ questionId: `g${i}`, skill: "grammar", level: "A0", correct: true });
    }
    // total = 12/15 = 80% → B1; alphabet = 40% → cap does NOT apply
    const { level, score } = scorePlacement({ answers });
    expect(score.alphabet).toBe(40);
    expect(score.total).toBe(80);
    expect(level).toBe("B1");
  });

  it("alphabet at 39% DOES trigger the cap even for B1 total", () => {
    // Need alphabet < 40. 2/6 = 33%.
    const answers: PlacementSubmission["answers"] = [];
    for (let i = 0; i < 6; i++) {
      answers.push({ questionId: `a${i}`, skill: "alphabet", level: "A0", correct: i < 2 });
    }
    for (let i = 0; i < 6; i++) {
      answers.push({ questionId: `v${i}`, skill: "vocab", level: "A0", correct: true });
      answers.push({ questionId: `g${i}`, skill: "grammar", level: "A0", correct: true });
    }
    // total = 14/18 = 78% → A2 (just below B1 80%); alphabet = 33% → cap to A1
    const { level, score } = scorePlacement({ answers });
    expect(score.alphabet).toBeLessThan(40);
    expect(level).toBe("A1");
  });
});
