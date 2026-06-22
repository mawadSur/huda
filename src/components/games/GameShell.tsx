"use client";

// Shared scaffolding for every game card: the question card chrome, prompt
// header, optional Arabic stimulus, and the post-answer feedback banner.
// Game cards (Mcq/Match/Type/Arrange/Listen/Flashcard) compose these.

import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { ArabicText } from "@/components/ArabicText";

// Result a scored card reports up to the engine.
export interface AnswerResult {
  correct: boolean;
}

export type OnAnswer = (correct: boolean) => void;

interface GameShellProps {
  prompt: string;
  arabic?: string;
  transliteration?: string;
  arabicSize?: "lg" | "xl" | "2xl" | "3xl";
  children: ReactNode;
}

export function GameShell({
  prompt,
  arabic,
  transliteration,
  arabicSize = "2xl",
  children,
}: GameShellProps) {
  return (
    <Card className="animate-rise">
      <h2 className="text-lg font-bold text-ink md:text-xl">{prompt}</h2>
      {arabic ? (
        <div className="mt-5 rounded-2xl bg-sand-100 py-7 text-center">
          <ArabicText size={arabicSize} className="text-brand-700">
            {arabic}
          </ArabicText>
          {transliteration ? (
            <p className="mt-3 text-sm font-medium uppercase tracking-wide text-ink/40">
              {transliteration}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="mt-6">{children}</div>
    </Card>
  );
}

// Feedback banner shown after a scored answer.
interface FeedbackProps {
  state: "correct" | "wrong";
  correctAnswer?: string;
  explanation?: string;
  onContinue: () => void;
  continueLabel?: string;
}

export function Feedback({
  state,
  correctAnswer,
  explanation,
  onContinue,
  continueLabel = "Continue",
}: FeedbackProps) {
  const isCorrect = state === "correct";
  return (
    <div
      className={`mt-6 rounded-2xl p-5 ${
        isCorrect ? "bg-brand-50 animate-pop" : "bg-accent-300/30 animate-shake"
      }`}
    >
      <p className={`text-lg font-extrabold ${isCorrect ? "text-brand-700" : "text-accent-600"}`}>
        {isCorrect ? "✅ Correct!" : "Not quite"}
      </p>
      {!isCorrect && correctAnswer ? (
        <p className="mt-1 text-sm text-ink/80">
          Answer: <span className="font-semibold">{correctAnswer}</span>
        </p>
      ) : null}
      {explanation ? <p className="mt-2 text-sm text-ink/70">{explanation}</p> : null}
      <button
        onClick={onContinue}
        autoFocus
        className={`mt-4 w-full rounded-xl py-3 text-base font-bold text-white transition-all active:translate-y-1 active:border-b-0 ${
          isCorrect
            ? "bg-brand-600 border-b-4 border-brand-800 hover:bg-brand-700"
            : "bg-accent-500 text-ink border-b-4 border-accent-600 hover:bg-accent-400"
        }`}
      >
        {continueLabel}
      </button>
    </div>
  );
}

// Fisher-Yates shuffle that returns the index permutation (so cards can map
// shuffled positions back to original indices).
export function shuffledIndices(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
