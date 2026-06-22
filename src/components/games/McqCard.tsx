"use client";

// Multiple-choice card. Shows the prompt, an optional Arabic stimulus, and the
// choices as big tappable buttons. After selection it highlights right/wrong,
// shows feedback + explanation, then reports up via onAnswer.

import { useState } from "react";
import type { McqQuestion } from "@/lib/types";
import { GameShell, Feedback, type OnAnswer } from "./GameShell";

interface Props {
  question: McqQuestion;
  onAnswer: OnAnswer;
}

export function McqCard({ question, onAnswer }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  const isCorrect = picked === question.answerIndex;

  function choose(i: number) {
    if (answered) return;
    setPicked(i);
  }

  function choiceClasses(i: number): string {
    const base =
      "w-full rounded-xl border-2 px-4 py-4 text-left text-base font-semibold transition-all";
    if (!answered) {
      return `${base} border-sand-200 bg-white hover:border-brand-300 hover:bg-brand-50 cursor-pointer`;
    }
    if (i === question.answerIndex) {
      return `${base} border-brand-500 bg-brand-50 text-brand-800`;
    }
    if (i === picked) {
      return `${base} border-accent-500 bg-accent-300/30 text-accent-600`;
    }
    return `${base} border-sand-200 bg-white opacity-50`;
  }

  return (
    <GameShell
      prompt={question.prompt}
      arabic={question.arabic}
      transliteration={question.transliteration}
    >
      <div className="grid gap-3">
        {question.choices.map((choice, i) => (
          <button
            key={i}
            type="button"
            disabled={answered}
            onClick={() => choose(i)}
            className={choiceClasses(i)}
          >
            {choice}
          </button>
        ))}
      </div>

      {answered ? (
        <Feedback
          state={isCorrect ? "correct" : "wrong"}
          correctAnswer={question.choices[question.answerIndex]}
          explanation={question.explanation}
          onContinue={() => onAnswer(isCorrect)}
        />
      ) : null}
    </GameShell>
  );
}
