// /learn — the gamified skill tree dashboard. Shows the learner's stats and a
// vertical, alternating path of lesson nodes grouped by unit. Unlock rule: a
// lesson is available if it's the first lesson OR the previous lesson (in
// curriculum order) is completed.

import Link from "next/link";
import { requireReadyProfile } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase-server";
import { UNITS, lessonsForUnit, orderedLessons } from "@/lib/curriculum";
import { LEVEL_LABELS, type LessonProgressRow, type Lesson } from "@/lib/types";
import { Logo } from "@/components/ui/Logo";
import { ArabicText } from "@/components/ArabicText";

// Renders per-user session/progress — must never be statically prerendered.
export const dynamic = "force-dynamic";

export default async function LearnPage() {
  const { profile } = await requireReadyProfile();

  const sb = await createServerSupabase();
  const { data } = await sb
    .from("lesson_progress")
    .select("*")
    .eq("user_id", profile.id);
  const rows = (data ?? []) as LessonProgressRow[];

  // Build lookups: completion + stars per lesson id.
  const progress = new Map<string, LessonProgressRow>();
  for (const row of rows) progress.set(row.lesson_id, row);

  const ordered = orderedLessons();
  const completed = new Set(
    ordered.filter((l) => progress.get(l.id)?.status === "completed").map((l) => l.id),
  );

  // A lesson is available if it's first OR the previous ordered lesson is done.
  function isAvailable(lesson: Lesson): boolean {
    const idx = ordered.findIndex((l) => l.id === lesson.id);
    if (idx <= 0) return true;
    return completed.has(ordered[idx - 1].id);
  }

  const greetingName = profile.display_name?.trim() || "there";

  return (
    <main className="min-h-screen bg-sand-50">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-sand-200 bg-sand-50/80 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-3">
          <Logo />
          <div className="flex items-center gap-3 text-sm font-bold">
            <span className="rounded-full bg-accent-300/40 px-3 py-1.5 text-accent-600">
              ⭐ {profile.xp} XP
            </span>
            <span className="rounded-full bg-brand-100 px-3 py-1.5 text-brand-700">
              🔥 {profile.streak}
            </span>
          </div>
        </div>
      </header>

      {/* Greeting */}
      <section className="mx-auto max-w-3xl px-5 pt-7">
        <div className="animate-rise rounded-3xl bg-brand-600 px-6 py-6 text-white">
          <h1 className="flex flex-wrap items-baseline gap-2 text-2xl font-extrabold">
            <ArabicText size="md" className="text-white">
              أهلاً
            </ArabicText>
            <span>Hi {greetingName}! 👋</span>
          </h1>
          <p className="mt-1 text-white/80">
            {LEVEL_LABELS[profile.level]} ·{" "}
            <span className="capitalize">{profile.variety}</span> Arabic
          </p>
        </div>
      </section>

      {/* Skill tree */}
      <section className="mx-auto max-w-3xl px-5 py-8">
        {UNITS.map((unit) => {
          const lessons = lessonsForUnit(unit.id);
          return (
            <div key={unit.id} className="mb-10">
              <div className="mb-6 flex items-center gap-3 rounded-2xl bg-white px-5 py-4 shadow-sm">
                <span className="text-3xl">{unit.emoji}</span>
                <div>
                  <h2 className="text-lg font-extrabold text-ink">{unit.title}</h2>
                  <p className="text-sm text-ink/60">{unit.subtitle}</p>
                </div>
              </div>

              <ol className="relative flex flex-col items-center gap-3">
                {lessons.map((lesson, i) => {
                  const row = progress.get(lesson.id);
                  const done = row?.status === "completed";
                  const available = isAvailable(lesson);
                  const stars = row?.stars ?? 0;
                  // Alternate left/center/right for a winding-path feel.
                  const offset = i % 4 === 1 ? "translate-x-10" : i % 4 === 3 ? "-translate-x-10" : "";
                  return (
                    <LessonNode
                      key={lesson.id}
                      lesson={lesson}
                      done={done}
                      available={available}
                      stars={stars}
                      offsetClass={offset}
                    />
                  );
                })}
              </ol>
            </div>
          );
        })}

        <p className="mt-4 text-center text-sm text-ink/40">
          Keep going — every lesson is a step toward{" "}
          <ArabicText size="md" className="text-brand-600">
            هدى
          </ArabicText>
          .
        </p>
      </section>
    </main>
  );
}

// ---------------------------------------------------------------------------
// A single lesson node on the path.
// ---------------------------------------------------------------------------

function LessonNode({
  lesson,
  done,
  available,
  stars,
  offsetClass,
}: {
  lesson: Lesson;
  done: boolean;
  available: boolean;
  stars: number;
  offsetClass: string;
}) {
  const clickable = done || available;

  const ring = done
    ? "border-brand-500 bg-brand-500 text-white shadow-lg shadow-brand-500/30"
    : available
      ? "border-accent-500 bg-white text-ink shadow-md hover:scale-105"
      : "border-sand-200 bg-sand-100 text-ink/30";

  const inner = (
    <div className={`flex flex-col items-center transition-transform ${offsetClass}`}>
      <div
        className={`flex h-20 w-20 items-center justify-center rounded-full border-4 text-3xl transition-all ${ring} ${
          clickable ? "cursor-pointer" : "cursor-not-allowed"
        }`}
      >
        {done ? "✓" : available ? lesson.emoji : "🔒"}
      </div>

      {/* Stars under completed nodes */}
      {done ? (
        <div className="mt-1 flex gap-0.5 text-sm">
          {[0, 1, 2].map((s) => (
            <span key={s} className={s < stars ? "" : "opacity-25 grayscale"}>
              ⭐
            </span>
          ))}
        </div>
      ) : null}

      <p
        className={`mt-1 max-w-[10rem] text-center text-sm font-bold ${
          clickable ? "text-ink" : "text-ink/40"
        }`}
      >
        {lesson.title}
      </p>
      <p className="max-w-[12rem] text-center text-xs text-ink/40">{lesson.subtitle}</p>
    </div>
  );

  if (!clickable) {
    return <li className="select-none">{inner}</li>;
  }

  return (
    <li>
      <Link href={`/learn/${lesson.id}`} className="block">
        {inner}
      </Link>
    </li>
  );
}
