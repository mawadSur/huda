"use client";

// The interactive placement test. On mount it fetches an AI-generated test
// from /api/placement/generate, presents the questions one at a time with a
// progress bar and immediate visual feedback, collects the answers, then POSTs
// them to /api/placement/submit and shows a friendly result.
//
// State machine: loading → running → submitting → done. Plus an `error` slot
// that overlays a retry button at any stage.

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ArabicText } from "@/components/ArabicText";
import { LEVEL_LABELS } from "@/lib/types";
import type {
  Level,
  PlacementQuestion,
  PlacementScore,
  PlacementSubmission,
} from "@/lib/types";

type Phase = "loading" | "running" | "submitting" | "done";

type AnswerLog = PlacementSubmission["answers"][number];

interface Result {
  level: Level;
  score: PlacementScore;
}

const SKILL_EMOJI: Record<string, string> = {
  alphabet: "🔤",
  vocab: "💬",
  grammar: "🧩",
};

export function PlacementClient() {
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>("loading");
  const [error, setError] = useState<string | null>(null);
  const [aiUnavailable, setAiUnavailable] = useState(false);

  const [questions, setQuestions] = useState<PlacementQuestion[]>([]);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<AnswerLog[]>([]);

  // Per-question feedback: which choice was tapped, and whether it was right.
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  const [result, setResult] = useState<Result | null>(null);

  // Bumping this re-runs the load effect (used by the retry button).
  const [reloadToken, setReloadToken] = useState(0);

  // Reset everything to the initial state, then trigger a fresh fetch.
  const retry = useCallback(() => {
    setError(null);
    setAiUnavailable(false);
    setQuestions([]);
    setAnswers([]);
    setCurrent(0);
    setPicked(null);
    setRevealed(false);
    setResult(null);
    setPhase("loading");
    setReloadToken((t) => t + 1);
  }, []);

  // Fetch the AI-generated test on mount and whenever retry bumps the token.
  // The async work lives inside the effect (with a cancellation guard) so all
  // state transitions happen after the await — the established pattern here.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/placement/generate", { method: "POST" });
        if (cancelled) return;
        if (res.status === 503) {
          setAiUnavailable(true);
          setError("The placement test isn't available right now.");
          setPhase("running");
          return;
        }
        if (!res.ok) {
          throw new Error(`generate failed: ${res.status}`);
        }
        const data = (await res.json()) as { questions?: PlacementQuestion[] };
        if (cancelled) return;
        const qs = Array.isArray(data.questions) ? data.questions : [];
        if (qs.length === 0) {
          throw new Error("no questions returned");
        }
        setQuestions(qs);
        setPhase("running");
      } catch {
        if (cancelled) return;
        setError("We couldn't build your test. Please try again.");
        setPhase("running");
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const submit = useCallback(
    async (finalAnswers: AnswerLog[]) => {
      setPhase("submitting");
      setError(null);
      try {
        const body: PlacementSubmission = { answers: finalAnswers };
        const res = await fetch("/api/placement/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`submit failed: ${res.status}`);
        const data = (await res.json()) as Result;
        setResult({ level: data.level, score: data.score });
        setPhase("done");
      } catch {
        setError("We couldn't save your results. Please try again.");
        setPhase("running");
      }
    },
    [],
  );

  function choose(index: number) {
    if (revealed) return; // lock after the first tap
    const q = questions[current];
    if (!q) return;
    const correct = index === q.answerIndex;
    setPicked(index);
    setRevealed(true);
    setAnswers((prev) => [
      ...prev,
      { questionId: q.id, skill: q.skill, level: q.level, correct },
    ]);
  }

  function advance() {
    const isLast = current >= questions.length - 1;
    if (isLast) {
      void submit(answers);
      return;
    }
    setCurrent((c) => c + 1);
    setPicked(null);
    setRevealed(false);
  }

  // ---- Loading ----
  if (phase === "loading") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="animate-pop text-6xl">🧭</div>
        <h1 className="mt-6 text-2xl font-extrabold text-ink">
          Building your test…
        </h1>
        <p className="mt-2 max-w-sm text-ink/60">
          Our AI is putting together a few questions to find your level. This
          takes a moment.
        </p>
        <div className="mt-8 w-56">
          <ProgressBar value={35} tone="accent" />
        </div>
      </div>
    );
  }

  // ---- Submitting ----
  if (phase === "submitting") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="animate-pop text-6xl">✨</div>
        <h1 className="mt-6 text-2xl font-extrabold text-ink">
          Scoring your answers…
        </h1>
        <div className="mt-8 w-56">
          <ProgressBar value={80} tone="accent" />
        </div>
      </div>
    );
  }

  // ---- Done / result ----
  if (phase === "done" && result) {
    return <ResultScreen result={result} onContinue={() => router.push("/learn")} />;
  }

  // ---- Error state (AI unavailable or generic) ----
  if (error && questions.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="text-6xl">{aiUnavailable ? "🔌" : "😕"}</div>
        <h1 className="mt-6 text-2xl font-extrabold text-ink">
          {aiUnavailable ? "Placement is taking a break" : "Something went wrong"}
        </h1>
        <p className="mt-2 max-w-sm text-ink/60">{error}</p>
        <div className="mt-8 flex gap-3">
          <Button onClick={retry}>Try again</Button>
          <Button variant="secondary" onClick={() => router.push("/learn")}>
            Skip for now
          </Button>
        </div>
      </div>
    );
  }

  // ---- Running a question ----
  const q = questions[current];
  if (!q) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <p className="text-ink/60">No question to show.</p>
        <Button className="mt-6" onClick={retry}>
          Restart
        </Button>
      </div>
    );
  }

  const progress = current + (revealed ? 1 : 0);

  return (
    <div className="flex flex-1 flex-col">
      {/* Header + progress */}
      <div className="mb-6">
        <div className="flex items-center justify-between text-sm font-semibold text-ink/50">
          <span>
            {SKILL_EMOJI[q.skill]} Question {current + 1} of {questions.length}
          </span>
          <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-brand-700">
            {q.level}
          </span>
        </div>
        <div className="mt-2">
          <ProgressBar value={progress} max={questions.length} />
        </div>
      </div>

      {/* Question card */}
      <Card className="animate-rise">
        <p className="text-lg font-bold text-ink">{q.prompt}</p>

        {q.arabic && (
          <div className="mt-5 rounded-2xl bg-sand-50 py-7 text-center">
            <ArabicText size="2xl" className="text-brand-700">
              {q.arabic}
            </ArabicText>
            {q.transliteration && (
              <p className="mt-3 text-sm font-medium uppercase tracking-wide text-ink/40">
                {q.transliteration}
              </p>
            )}
          </div>
        )}

        {/* Choices */}
        <div className="mt-6 grid gap-3">
          {q.choices.map((choice, i) => {
            const isCorrect = i === q.answerIndex;
            const isPicked = i === picked;

            let tone =
              "border-sand-200 bg-white text-ink hover:bg-sand-50 hover:border-brand-300";
            let anim = "";
            if (revealed) {
              if (isCorrect) {
                tone = "border-brand-500 bg-brand-50 text-brand-800";
              } else if (isPicked) {
                tone = "border-red-400 bg-red-50 text-red-700";
                anim = "animate-shake";
              } else {
                tone = "border-sand-200 bg-white text-ink/40";
              }
            }

            return (
              <button
                key={`${q.id}-${i}`}
                type="button"
                disabled={revealed}
                onClick={() => choose(i)}
                className={`flex items-center justify-between rounded-2xl border-2 px-5 py-4 text-left text-base font-semibold transition-all disabled:cursor-default ${tone} ${anim}`}
              >
                <span>{choice}</span>
                {revealed && isCorrect && <span className="text-xl">✓</span>}
                {revealed && isPicked && !isCorrect && (
                  <span className="text-xl">✕</span>
                )}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Footer action */}
      <div className="mt-6 flex justify-end">
        <Button size="lg" disabled={!revealed} onClick={advance}>
          {current >= questions.length - 1 ? "See my level" : "Next"}
        </Button>
      </div>

      {error && (
        <p className="mt-4 text-center text-sm font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

// ---- Result screen ----
function ResultScreen({
  result,
  onContinue,
}: {
  result: Result;
  onContinue: () => void;
}) {
  const { level, score } = result;
  const rows: { label: string; emoji: string; value: number }[] = [
    { label: "Alphabet", emoji: "🔤", value: score.alphabet },
    { label: "Vocabulary", emoji: "💬", value: score.vocab },
    { label: "Grammar", emoji: "🧩", value: score.grammar },
  ];

  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <div className="animate-pop text-7xl">🎉</div>
      <p className="mt-4 text-sm font-semibold uppercase tracking-wide text-ink/40">
        You&apos;re placed at
      </p>
      <h1 className="mt-2 text-4xl font-extrabold text-brand-600">
        {LEVEL_LABELS[level]}
      </h1>
      <p className="mt-1 text-ink/60">Level {level}</p>

      <Card className="mt-8 w-full max-w-sm animate-rise text-left">
        <h2 className="text-sm font-bold uppercase tracking-wide text-ink/50">
          Your breakdown
        </h2>
        <div className="mt-4 space-y-4">
          {rows.map((r) => (
            <div key={r.label}>
              <div className="mb-1 flex items-center justify-between text-sm font-semibold text-ink">
                <span>
                  {r.emoji} {r.label}
                </span>
                <span className="text-ink/50">{r.value}%</span>
              </div>
              <ProgressBar value={r.value} />
            </div>
          ))}
          <div className="border-t border-sand-200 pt-4">
            <div className="mb-1 flex items-center justify-between text-sm font-bold text-ink">
              <span>Overall</span>
              <span>{score.total}%</span>
            </div>
            <ProgressBar value={score.total} tone="accent" />
          </div>
        </div>
      </Card>

      <Button size="lg" className="mt-8" onClick={onContinue}>
        Start learning →
      </Button>
    </div>
  );
}
