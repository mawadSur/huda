"use client";

// Flashcard — teaches a word. Arabic on the front, tap to flip to the English
// (with transliteration). No scoring: "Got it" advances and always counts as
// correct. Provides a quick TTS replay if available.

import { useState } from "react";
import type { FlashcardQuestion } from "@/lib/types";
import { ArabicText } from "@/components/ArabicText";
import { GameShell, type OnAnswer } from "./GameShell";

interface Props {
  question: FlashcardQuestion;
  onAnswer: OnAnswer;
}

export function Flashcard({ question, onAnswer }: Props) {
  const [flipped, setFlipped] = useState(false);

  function speak() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(question.arabic);
      utt.lang = "ar";
      utt.rate = 0.85;
      window.speechSynthesis.speak(utt);
    } catch {
      // no-op — TTS is a nice-to-have here.
    }
  }

  return (
    <GameShell prompt={question.prompt}>
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="flex min-h-[15rem] w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-sand-200 bg-gradient-to-b from-white to-sand-50 p-8 text-center transition-all hover:border-brand-300 active:scale-[0.99]"
      >
        {!flipped ? (
          <>
            <ArabicText size="3xl" className="text-brand-700">
              {question.arabic}
            </ArabicText>
            {question.transliteration ? (
              <p className="text-sm font-medium uppercase tracking-wide text-ink/40">
                {question.transliteration}
              </p>
            ) : null}
            <p className="mt-2 text-xs text-ink/40">Tap to reveal meaning</p>
          </>
        ) : (
          <>
            <p className="text-3xl font-extrabold text-ink animate-pop">{question.english}</p>
            <ArabicText size="lg" className="text-brand-600/70">
              {question.arabic}
            </ArabicText>
            <p className="mt-2 text-xs text-ink/40">Tap to flip back</p>
          </>
        )}
      </button>

      <div className="mt-4 flex gap-3">
        <button
          type="button"
          onClick={speak}
          className="rounded-xl border-2 border-sand-200 bg-white px-4 py-3 text-base font-semibold text-ink transition-all hover:bg-sand-100 active:translate-y-0.5"
          aria-label="Play pronunciation"
        >
          🔊
        </button>
        <button
          type="button"
          onClick={() => onAnswer(true)}
          className="flex-1 rounded-xl border-b-4 border-brand-800 bg-brand-600 py-3 text-base font-bold text-white transition-all hover:bg-brand-700 active:translate-y-1 active:border-b-0"
        >
          Got it 👍
        </button>
      </div>
    </GameShell>
  );
}
