"use client";

// Arrange card. Shuffled token chips (Arabic) sit in a "bank"; tapping a chip
// moves it into the answer row, tapping a placed chip returns it. When the
// answer row is full, Check compares the built order to correctOrder.

import { useMemo, useState } from "react";
import type { ArrangeQuestion } from "@/lib/types";
import { checkArrangeOrder } from "@/lib/answer-check";
import { ArabicText } from "@/components/ArabicText";
import { GameShell, Feedback, shuffledIndices, type OnAnswer } from "./GameShell";

interface Props {
  question: ArrangeQuestion;
  onAnswer: OnAnswer;
}

export function ArrangeCard({ question, onAnswer }: Props) {
  const tokens = question.tokens;
  // Display order of the chip bank (each entry is an index into `tokens`).
  const bankOrder = useMemo(() => shuffledIndices(tokens.length), [tokens.length]);

  // `built` holds token indices the learner has placed, in order.
  const [built, setBuilt] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const placed = new Set(built);
  const complete = built.length === tokens.length;
  const isCorrect = submitted && checkArrangeOrder(built, question.correctOrder);

  function place(tokenIdx: number) {
    if (submitted || placed.has(tokenIdx)) return;
    setBuilt((b) => [...b, tokenIdx]);
  }

  function remove(slot: number) {
    if (submitted) return;
    setBuilt((b) => b.filter((_, i) => i !== slot));
  }

  const correctSentence = question.correctOrder.map((i) => tokens[i]).join(" ");

  return (
    <GameShell prompt={question.prompt}>
      {/* Answer row */}
      <div
        dir="rtl"
        className="flex min-h-[4.5rem] flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-sand-200 bg-sand-100/60 p-3"
      >
        {built.length === 0 ? (
          <span className="px-2 text-sm text-ink/40" dir="ltr">
            Tap the words below to build the sentence
          </span>
        ) : (
          built.map((tokenIdx, slot) => (
            <button
              key={`b-${slot}`}
              type="button"
              disabled={submitted}
              onClick={() => remove(slot)}
              className="rounded-xl border-2 border-brand-300 bg-brand-50 px-3 py-2 transition-all hover:border-brand-400 active:translate-y-0.5"
            >
              <ArabicText size="md">{tokens[tokenIdx]}</ArabicText>
            </button>
          ))
        )}
      </div>

      {/* Token bank */}
      <div dir="rtl" className="mt-4 flex flex-wrap gap-2">
        {bankOrder.map((tokenIdx) => {
          const used = placed.has(tokenIdx);
          return (
            <button
              key={`t-${tokenIdx}`}
              type="button"
              disabled={used || submitted}
              onClick={() => place(tokenIdx)}
              className={`rounded-xl border-2 px-3 py-2 transition-all ${
                used
                  ? "border-sand-200 bg-sand-100 opacity-30"
                  : "border-sand-200 bg-white hover:border-brand-300 hover:bg-brand-50 active:translate-y-0.5"
              }`}
            >
              <ArabicText size="md">{tokens[tokenIdx]}</ArabicText>
            </button>
          );
        })}
      </div>

      {!submitted ? (
        <button
          type="button"
          onClick={() => setSubmitted(true)}
          disabled={!complete}
          className="mt-5 w-full rounded-xl border-b-4 border-brand-800 bg-brand-600 py-3 text-base font-bold text-white transition-all hover:bg-brand-700 active:translate-y-1 active:border-b-0 disabled:opacity-50 disabled:pointer-events-none"
        >
          Check
        </button>
      ) : (
        <Feedback
          state={isCorrect ? "correct" : "wrong"}
          correctAnswer={correctSentence}
          explanation={question.explanation}
          onContinue={() => onAnswer(isCorrect)}
        />
      )}
    </GameShell>
  );
}
