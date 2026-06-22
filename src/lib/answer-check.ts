// Pure answer-checking logic shared by the game cards. Extracted from the card
// components so the scoring path — which decides XP and stars — is unit-testable
// without rendering React. The cards import these; keep behaviour identical to
// what the learner experiences in the UI.

// Type-the-answer comparison: case- and whitespace-insensitive.
export function normalizeAnswer(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

// True when the typed input matches any accepted answer (after normalization).
export function checkTypeAnswer(input: string, accepted: string[]): boolean {
  const norm = normalizeAnswer(input);
  return accepted.some((a) => normalizeAnswer(a) === norm);
}

// Arrange comparison: the built sequence of token indices must equal the
// expected order exactly — same length, same indices in the same positions.
export function checkArrangeOrder(built: number[], correctOrder: number[]): boolean {
  return (
    built.length === correctOrder.length &&
    built.every((tokenIdx, i) => tokenIdx === correctOrder[i])
  );
}

// Match comparison: a left/right selection is a correct pair iff the two refer
// to the same pair index.
export function isMatchPair(left: number, right: number): boolean {
  return left === right;
}
