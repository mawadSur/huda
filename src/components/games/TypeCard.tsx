"use client";

// Type-the-answer card. Free-text input compared case/space-insensitively
// against the accepted answers. Submit on Enter or the Check button.

import { useState } from "react";
import type { TypeQuestion } from "@/lib/types";
import { checkTypeAnswer } from "@/lib/answer-check";
import { GameShell, Feedback, type OnAnswer } from "./GameShell";

interface Props {
  question: TypeQuestion;
  onAnswer: OnAnswer;
}

export function TypeCard({ question, onAnswer }: Props) {
  const [value, setValue] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const isCorrect = submitted && checkTypeAnswer(value, question.accepted);

  function submit() {
    if (submitted || !value.trim()) return;
    setSubmitted(true);
  }

  return (
    <GameShell prompt={question.prompt} arabic={question.arabic}>
      <input
        type="text"
        value={value}
        autoFocus
        disabled={submitted}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
        }}
        placeholder="Type your answer…"
        className="w-full rounded-xl border-2 border-sand-200 bg-white px-4 py-4 text-base font-medium text-ink outline-none transition-all focus:border-brand-400 disabled:opacity-70"
      />

      {!submitted ? (
        <button
          type="button"
          onClick={submit}
          disabled={!value.trim()}
          className="mt-4 w-full rounded-xl border-b-4 border-brand-800 bg-brand-600 py-3 text-base font-bold text-white transition-all hover:bg-brand-700 active:translate-y-1 active:border-b-0 disabled:opacity-50 disabled:pointer-events-none"
        >
          Check
        </button>
      ) : (
        <Feedback
          state={isCorrect ? "correct" : "wrong"}
          correctAnswer={question.accepted[0]}
          explanation={question.explanation}
          onContinue={() => onAnswer(isCorrect)}
        />
      )}
    </GameShell>
  );
}
