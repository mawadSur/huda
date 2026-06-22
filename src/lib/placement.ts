// Pure, testable placement scoring. Takes the answers the client collected
// during the placement test and computes a per-skill percentage plus an
// overall level. No I/O, no AI — just arithmetic, so it's trivially unit
// tested and the same logic can be trusted server-side (the submit route
// recomputes the level from the submission rather than trusting a client
// claim about the final level).

import type {
  Level,
  PlacementScore,
  PlacementSubmission,
  Skill,
} from "./types";

const SKILL_KEYS: Skill[] = ["alphabet", "vocab", "grammar"];

// Percentage (0–100, rounded) of `correct` answers among the supplied set.
// Returns 0 when there are no answers, so an unprobed skill reads as 0.
function pct(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 100);
}

// Map an overall percentage to a working level.
//   <30  → A0 (absolute beginner)
//   30–<55 → A1 (beginner)
//   55–<80 → A2 (elementary)
//   ≥80  → B1 (intermediate)
function levelForTotal(total: number): Level {
  if (total >= 80) return "B1";
  if (total >= 55) return "A2";
  if (total >= 30) return "A1";
  return "A0";
}

// Score a placement submission into a per-skill breakdown plus a level.
//
// Per skill: % correct among that skill's answered questions (0 if none).
// Total: % correct across *all* answered questions.
//
// Guard rail: you can't be placed above A1 without being able to read, so if
// the alphabet score is below 40 we cap the level at A1 regardless of how
// strong vocab/grammar look.
export function scorePlacement(
  sub: PlacementSubmission,
): { level: Level; score: PlacementScore } {
  const answers = sub.answers ?? [];

  // Per-skill tallies.
  const tally: Record<Skill, { correct: number; total: number }> = {
    alphabet: { correct: 0, total: 0 },
    vocab: { correct: 0, total: 0 },
    grammar: { correct: 0, total: 0 },
  };

  let overallCorrect = 0;
  let overallTotal = 0;

  for (const a of answers) {
    const bucket = tally[a.skill];
    if (!bucket) continue; // ignore answers with an unknown skill
    bucket.total += 1;
    overallTotal += 1;
    if (a.correct) {
      bucket.correct += 1;
      overallCorrect += 1;
    }
  }

  const score: PlacementScore = {
    alphabet: pct(tally.alphabet.correct, tally.alphabet.total),
    vocab: pct(tally.vocab.correct, tally.vocab.total),
    grammar: pct(tally.grammar.correct, tally.grammar.total),
    total: pct(overallCorrect, overallTotal),
  };

  let level = levelForTotal(score.total);

  // Can't read → cap at A1, no matter how strong the spoken skills are.
  if (score.alphabet < 40 && (level === "A2" || level === "B1")) {
    level = "A1";
  }

  return { level, score };
}

// Re-export the canonical skill list for callers that want to iterate.
export { SKILL_KEYS };
