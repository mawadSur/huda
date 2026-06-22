"use client";

// The game engine. Fetches AI-generated LessonContent, runs the learner
// through one question at a time with a progress bar, scores the answers,
// posts the result to /api/progress, then shows a celebration screen.

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { GameQuestion, Lesson, LessonContent } from "@/lib/types";
import { nextLesson } from "@/lib/curriculum";
import { Card } from "@/components/ui/Card";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ArabicText } from "@/components/ArabicText";
import { McqCard } from "@/components/games/McqCard";
import { MatchCard } from "@/components/games/MatchCard";
import { TypeCard } from "@/components/games/TypeCard";
import { ArrangeCard } from "@/components/games/ArrangeCard";
import { ListenCard } from "@/components/games/ListenCard";
import { Flashcard } from "@/components/games/Flashcard";

interface ProgressResult {
  ok: true;
  score: number;
  stars: number;
  earnedXp: number;
  totalXp: number;
  streak: number;
  level: string;
  firstCompletion: boolean;
}

type Phase = "loading" | "error" | "playing" | "saving" | "done";

export function LessonClient({ lesson }: { lesson: Lesson }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("loading");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [content, setContent] = useState<LessonContent | null>(null);

  const [index, setIndex] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [result, setResult] = useState<ProgressResult | null>(null);

  // ---- Load lesson content ----
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setPhase("loading");
      try {
        const res = await fetch(`/api/lessons/${lesson.id}`, { cache: "no-store" });
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { error?: string } | null;
          const fallback =
            res.status === 503
              ? "Lessons aren't available right now. Please try again later."
              : "We couldn't load this lesson. Please try again.";
          if (!cancelled) {
            setErrorMsg(body?.error ?? fallback);
            setPhase("error");
          }
          return;
        }
        const data = (await res.json()) as LessonContent;
        if (!cancelled) {
          setContent(data);
          setPhase("playing");
        }
      } catch {
        if (!cancelled) {
          setErrorMsg("Network hiccup — check your connection and try again.");
          setPhase("error");
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [lesson.id]);

  const total = content?.questions.length ?? 0;

  const finish = useCallback(
    async (finalCorrect: number, finalTotal: number) => {
      setPhase("saving");
      try {
        const res = await fetch("/api/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lessonId: lesson.id,
            correct: finalCorrect,
            total: finalTotal,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as ProgressResult;
          setResult(data);
        } else {
          setResult(null);
        }
      } catch {
        setResult(null);
      } finally {
        setPhase("done");
      }
    },
    [lesson.id],
  );

  const onAnswer = useCallback(
    (wasCorrect: boolean) => {
      if (!content) return;
      const nextCorrect = correct + (wasCorrect ? 1 : 0);
      const nextIndex = index + 1;
      setCorrect(nextCorrect);
      if (nextIndex >= content.questions.length) {
        void finish(nextCorrect, content.questions.length);
      } else {
        setIndex(nextIndex);
      }
    },
    [content, correct, index, finish],
  );

  if (phase === "loading") return <LoadingState lesson={lesson} />;
  if (phase === "error") return <ErrorState message={errorMsg} onRetry={() => router.refresh()} />;
  if (phase === "saving") return <SavingState />;

  if (phase === "done") {
    const fallbackScore = total > 0 ? Math.round((correct / total) * 100) : 0;
    return (
      <ResultScreen
        lesson={lesson}
        result={result}
        fallbackScore={fallbackScore}
        onNext={(id) => router.push(`/learn/${id}`)}
      />
    );
  }

  // phase === "playing"
  if (!content || total === 0) {
    return <ErrorState message="This lesson has no questions yet." onRetry={() => router.refresh()} />;
  }

  const question = content.questions[index];
  return (
    <div className="mx-auto max-w-2xl px-5 py-6">
      <div className="mb-5 flex items-center gap-3">
        <ButtonLink href="/learn" variant="ghost" size="sm" aria-label="Quit lesson">
          ✕
        </ButtonLink>
        <ProgressBar value={index} max={total} className="flex-1" />
        <span className="w-12 text-right text-sm font-bold text-ink/50">
          {index + 1}/{total}
        </span>
      </div>

      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-brand-600">
        {content.title}
      </p>

      <GameSwitch key={question.id} question={question} onAnswer={onAnswer} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Question dispatcher — switches on the discriminant.
// ---------------------------------------------------------------------------

function GameSwitch({
  question,
  onAnswer,
}: {
  question: GameQuestion;
  onAnswer: (correct: boolean) => void;
}) {
  switch (question.kind) {
    case "mcq":
      return <McqCard question={question} onAnswer={onAnswer} />;
    case "match":
      return <MatchCard question={question} onAnswer={onAnswer} />;
    case "type":
      return <TypeCard question={question} onAnswer={onAnswer} />;
    case "arrange":
      return <ArrangeCard question={question} onAnswer={onAnswer} />;
    case "listen":
      return <ListenCard question={question} onAnswer={onAnswer} />;
    case "flashcard":
      return <Flashcard question={question} onAnswer={onAnswer} />;
  }
}

// ---------------------------------------------------------------------------
// Status screens
// ---------------------------------------------------------------------------

function LoadingState({ lesson }: { lesson: Lesson }) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="animate-pop text-6xl">{lesson.emoji}</div>
      <h1 className="mt-5 text-2xl font-extrabold text-ink">{lesson.title}</h1>
      <p className="mt-2 text-ink/60">{lesson.subtitle}</p>
      <div className="mt-8 flex items-center gap-2 text-brand-600">
        <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-brand-500 [animation-delay:-0.3s]" />
        <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-brand-500 [animation-delay:-0.15s]" />
        <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-brand-500" />
      </div>
      <p className="mt-4 text-sm text-ink/40">Building your lesson…</p>
    </div>
  );
}

function SavingState() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="animate-pop text-6xl">🎉</div>
      <p className="mt-5 text-lg font-bold text-ink">Saving your progress…</p>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <div className="text-6xl">😅</div>
      <h1 className="mt-5 text-2xl font-extrabold text-ink">Something went wrong</h1>
      <p className="mt-2 text-ink/60">{message}</p>
      <div className="mt-8 flex gap-3">
        <Button onClick={onRetry}>Try again</Button>
        <ButtonLink href="/learn" variant="secondary">
          Back to learn
        </ButtonLink>
      </div>
    </div>
  );
}

function ResultScreen({
  lesson,
  result,
  fallbackScore,
  onNext,
}: {
  lesson: Lesson;
  result: ProgressResult | null;
  fallbackScore: number;
  onNext: (id: string) => void;
}) {
  const score = result?.score ?? fallbackScore;
  const stars = result?.stars ?? (score >= 90 ? 3 : score >= 70 ? 2 : score >= 1 ? 1 : 0);
  const earnedXp = result?.earnedXp ?? 0;
  const upcoming = nextLesson(lesson.id);

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md flex-col items-center justify-center px-6 py-10 text-center">
      <div className="animate-pop text-7xl">{stars >= 2 ? "🎉" : "💪"}</div>
      <h1 className="mt-4 text-3xl font-extrabold text-ink">Lesson complete!</h1>

      <div className="mt-5 flex gap-2 text-5xl">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={`animate-pop ${i < stars ? "" : "opacity-25 grayscale"}`}
            style={{ animationDelay: `${i * 120}ms` }}
          >
            ⭐
          </span>
        ))}
      </div>

      <Card className="mt-7 w-full">
        <div className="grid grid-cols-2 gap-4">
          <Stat label="Score" value={`${score}%`} />
          <Stat label="XP earned" value={`+${earnedXp}`} tone="accent" />
          {result ? <Stat label="Total XP" value={`${result.totalXp}`} /> : null}
          {result ? <Stat label="Streak" value={`🔥 ${result.streak}`} /> : null}
        </div>
        {result?.firstCompletion ? (
          <p className="mt-4 rounded-xl bg-brand-50 py-2 text-sm font-semibold text-brand-700">
            First completion — nice work!
          </p>
        ) : null}
        {!result ? (
          <p className="mt-4 text-xs text-ink/40">
            We couldn&apos;t save your XP this time, but your answers were{" "}
            <ArabicText size="md" className="text-brand-600">
              ممتاز
            </ArabicText>{" "}
            great.
          </p>
        ) : null}
      </Card>

      <div className="mt-8 flex w-full flex-col gap-3">
        {upcoming ? (
          <Button size="lg" onClick={() => onNext(upcoming.id)}>
            Next lesson →
          </Button>
        ) : null}
        <ButtonLink href="/learn" variant="secondary" size="lg">
          Back to learn
        </ButtonLink>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "brand",
}: {
  label: string;
  value: string;
  tone?: "brand" | "accent";
}) {
  return (
    <div className="rounded-xl bg-sand-100 px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink/40">{label}</p>
      <p
        className={`mt-1 text-2xl font-extrabold ${
          tone === "accent" ? "text-accent-600" : "text-brand-700"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
