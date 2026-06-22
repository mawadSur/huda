// Presentational stats header for the learn/profile pages. Shows a greeting,
// the current level badge, an XP bar toward the next 100-XP milestone, and the
// daily streak. Self-contained and dependency-light — pass it plain values.

import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { LEVEL_LABELS, type Level } from "@/lib/types";

interface StatsBarProps {
  displayName?: string | null;
  level: Level;
  xp: number;
  streak: number;
}

export function StatsBar({ displayName, level, xp, streak }: StatsBarProps) {
  const name = displayName?.trim() || "there";
  // XP progress toward the next 100-XP milestone — purely cosmetic.
  const xpIntoLevel = ((xp % 100) + 100) % 100;

  return (
    <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink/50">Welcome back</p>
        <h2 className="truncate text-2xl font-extrabold text-ink">
          {name} <span aria-hidden>👋</span>
        </h2>
        <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-3 py-1 text-sm font-semibold text-brand-700">
          {level} · {LEVEL_LABELS[level]}
        </span>
      </div>

      <div className="flex items-center gap-5">
        {/* XP */}
        <div className="min-w-[8rem]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-ink/60">XP</span>
            <span className="text-sm font-bold text-brand-700">{xp.toLocaleString()}</span>
          </div>
          <ProgressBar value={xpIntoLevel} max={100} className="mt-1.5" />
        </div>

        {/* Streak */}
        <div className="flex flex-col items-center rounded-2xl bg-accent-500/15 px-4 py-2">
          <span className="text-2xl leading-none" aria-hidden>
            🔥
          </span>
          <span className="mt-1 text-lg font-extrabold leading-none text-ink">{streak}</span>
          <span className="text-[0.7rem] font-semibold uppercase tracking-wide text-ink/50">
            {streak === 1 ? "day" : "days"}
          </span>
        </div>
      </div>
    </Card>
  );
}
