"use client";

// Match card. Two columns: Arabic (left) and English (right), each shuffled.
// Tap one from each side to pair them. Correct pairs lock in green; a wrong
// pair flashes and clears. When every pair is resolved, reports whether the
// learner made any mistakes along the way.

import { useMemo, useState } from "react";
import type { MatchQuestion } from "@/lib/types";
import { isMatchPair } from "@/lib/answer-check";
import { ArabicText } from "@/components/ArabicText";
import { GameShell, Feedback, shuffledIndices, type OnAnswer } from "./GameShell";

interface Props {
  question: MatchQuestion;
  onAnswer: OnAnswer;
}

export function MatchCard({ question, onAnswer }: Props) {
  const pairs = question.pairs;
  const leftOrder = useMemo(() => shuffledIndices(pairs.length), [pairs.length]);
  const rightOrder = useMemo(() => shuffledIndices(pairs.length), [pairs.length]);

  const [selLeft, setSelLeft] = useState<number | null>(null);
  const [selRight, setSelRight] = useState<number | null>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [wrongFlash, setWrongFlash] = useState<{ left: number; right: number } | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const allMatched = matched.size === pairs.length;

  function tryResolve(left: number | null, right: number | null) {
    if (left === null || right === null) return;
    if (isMatchPair(left, right)) {
      const next = new Set(matched);
      next.add(left);
      setMatched(next);
      setSelLeft(null);
      setSelRight(null);
    } else {
      setMistakes((m) => m + 1);
      setWrongFlash({ left, right });
      setTimeout(() => {
        setWrongFlash(null);
        setSelLeft(null);
        setSelRight(null);
      }, 500);
    }
  }

  function pickLeft(idx: number) {
    if (matched.has(idx) || wrongFlash) return;
    const next = selLeft === idx ? null : idx;
    setSelLeft(next);
    tryResolve(next, selRight);
  }

  function pickRight(idx: number) {
    if (matched.has(idx) || wrongFlash) return;
    const next = selRight === idx ? null : idx;
    setSelRight(next);
    tryResolve(selLeft, next);
  }

  function tileClasses(idx: number, side: "left" | "right"): string {
    const base =
      "w-full rounded-xl border-2 px-3 py-4 text-center font-semibold transition-all";
    if (matched.has(idx)) {
      return `${base} border-brand-500 bg-brand-50 text-brand-700 opacity-70`;
    }
    const selected = side === "left" ? selLeft === idx : selRight === idx;
    const flashing = wrongFlash && (side === "left" ? wrongFlash.left === idx : wrongFlash.right === idx);
    if (flashing) {
      return `${base} border-accent-500 bg-accent-300/40 animate-shake`;
    }
    if (selected) {
      return `${base} border-brand-500 bg-brand-100 text-brand-800`;
    }
    return `${base} border-sand-200 bg-white hover:border-brand-300 hover:bg-brand-50 cursor-pointer`;
  }

  return (
    <GameShell prompt={question.prompt}>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-3">
          {leftOrder.map((idx) => (
            <button
              key={`l-${idx}`}
              type="button"
              disabled={matched.has(idx) || allMatched}
              onClick={() => pickLeft(idx)}
              className={tileClasses(idx, "left")}
            >
              <ArabicText size="md">{pairs[idx].left}</ArabicText>
            </button>
          ))}
        </div>
        <div className="grid gap-3">
          {rightOrder.map((idx) => (
            <button
              key={`r-${idx}`}
              type="button"
              disabled={matched.has(idx) || allMatched}
              onClick={() => pickRight(idx)}
              className={tileClasses(idx, "right")}
            >
              {pairs[idx].right}
            </button>
          ))}
        </div>
      </div>

      {allMatched ? (
        <Feedback
          state={mistakes === 0 ? "correct" : "wrong"}
          explanation={
            mistakes === 0
              ? question.explanation
              : `You matched them all — but with ${mistakes} mismatch${
                  mistakes === 1 ? "" : "es"
                } along the way.`
          }
          onContinue={() => onAnswer(mistakes === 0)}
        />
      ) : null}
    </GameShell>
  );
}
