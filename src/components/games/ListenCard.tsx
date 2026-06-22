"use client";

// Listening card. A big Play button speaks the Arabic via the Web Speech API
// (SpeechSynthesis, lang="ar"); the learner then picks the meaning. Degrades
// gracefully when speechSynthesis is unavailable: it reveals the Arabic +
// transliteration so the question is still answerable.

import { useState } from "react";
import type { ListenQuestion } from "@/lib/types";
import { ArabicText } from "@/components/ArabicText";
import { GameShell, Feedback, type OnAnswer } from "./GameShell";

interface Props {
  question: ListenQuestion;
  onAnswer: OnAnswer;
}

export function ListenCard({ question, onAnswer }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  // Assume TTS works until a Play attempt proves otherwise. Starting `true`
  // keeps SSR and the client's first render in sync (no hydration mismatch).
  const [supported, setSupported] = useState(true);
  const [speaking, setSpeaking] = useState(false);

  const answered = picked !== null;
  const isCorrect = picked === question.answerIndex;

  function play() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSupported(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(question.ttsText);
      utt.lang = "ar";
      utt.rate = 0.85;
      utt.onstart = () => setSpeaking(true);
      utt.onend = () => setSpeaking(false);
      utt.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utt);
    } catch {
      setSupported(false);
    }
  }

  function choiceClasses(i: number): string {
    const base =
      "w-full rounded-xl border-2 px-4 py-4 text-left text-base font-semibold transition-all";
    if (!answered) {
      return `${base} border-sand-200 bg-white hover:border-brand-300 hover:bg-brand-50 cursor-pointer`;
    }
    if (i === question.answerIndex) return `${base} border-brand-500 bg-brand-50 text-brand-800`;
    if (i === picked) return `${base} border-accent-500 bg-accent-300/30 text-accent-600`;
    return `${base} border-sand-200 bg-white opacity-50`;
  }

  return (
    <GameShell prompt={question.prompt}>
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-sand-100 py-7">
        <button
          type="button"
          onClick={play}
          className={`flex h-24 w-24 items-center justify-center rounded-full bg-brand-600 text-5xl text-white shadow-lg shadow-brand-600/30 transition-all hover:bg-brand-700 active:scale-95 ${
            speaking ? "animate-pop" : ""
          }`}
          aria-label="Play audio"
        >
          🔊
        </button>
        {supported ? (
          <p className="text-sm text-ink/50">Tap to listen</p>
        ) : (
          <div className="text-center">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink/40">
              Audio unavailable — read instead
            </p>
            <ArabicText size="xl" className="text-brand-700">
              {question.ttsText}
            </ArabicText>
            {question.transliteration ? (
              <p className="mt-2 text-sm text-ink/50">{question.transliteration}</p>
            ) : null}
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-3">
        {question.choices.map((choice, i) => (
          <button
            key={i}
            type="button"
            disabled={answered}
            onClick={() => !answered && setPicked(i)}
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
