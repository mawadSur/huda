// Profile page — the learner's "trophy room": stats header, chosen variety,
// placement results (overall level + per-skill scores), lessons completed,
// total stars earned, and a sign-out button.

import { requireProfile } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase-server";
import {
  VARIETIES,
  LEVEL_LABELS,
  SKILLS,
  type Level,
  type PlacementScore,
  type Skill,
} from "@/lib/types";
import { LESSONS } from "@/lib/curriculum";
import { Card } from "@/components/ui/Card";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { StatsBar } from "@/components/dashboard/StatsBar";

export const dynamic = "force-dynamic";

interface PlacementSummary {
  level: Level;
  score: PlacementScore;
}

export default async function ProfilePage() {
  const { profile } = await requireProfile();
  const sb = await createServerSupabase();

  // Latest placement result + all progress rows, in parallel.
  const [{ data: placementRow }, { data: progressRows }] = await Promise.all([
    sb
      .from("placement_results")
      .select("level, score")
      .eq("user_id", profile.id)
      .order("taken_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    sb
      .from("lesson_progress")
      .select("status, stars")
      .eq("user_id", profile.id),
  ]);

  const placement: PlacementSummary | null = placementRow
    ? { level: placementRow.level as Level, score: (placementRow.score ?? {}) as PlacementScore }
    : null;

  const rows = progressRows ?? [];
  const completedCount = rows.filter((r) => r.status === "completed").length;
  const totalStars = rows.reduce((sum, r) => sum + (r.stars ?? 0), 0);
  const totalLessons = LESSONS.length;
  const maxStars = totalLessons * 3;

  const variety = VARIETIES.find((v) => v.id === profile.variety);

  return (
    <main className="min-h-screen">
      {/* Nav */}
      <header className="mx-auto flex max-w-3xl items-center justify-between px-6 py-5">
        <Logo />
        <ButtonLink href="/learn" variant="ghost" size="sm">
          ← Back to learning
        </ButtonLink>
      </header>

      <section className="mx-auto max-w-3xl space-y-6 px-6 pb-16">
        <h1 className="text-3xl font-extrabold text-ink">Your profile</h1>

        <StatsBar
          displayName={profile.display_name}
          level={profile.level}
          xp={profile.xp}
          streak={profile.streak}
        />

        {/* Variety */}
        <Card>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-ink/50">
            Learning
          </h3>
          <p className="mt-1 text-xl font-bold text-brand-700">
            {variety?.label ?? "Arabic"}
          </p>
          {variety?.blurb && <p className="mt-1 text-sm text-ink/60">{variety.blurb}</p>}
        </Card>

        {/* Progress summary */}
        <div className="grid gap-5 sm:grid-cols-2">
          <Card className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-ink/50">
              Lessons completed
            </p>
            <p className="mt-2 text-4xl font-extrabold text-brand-700">
              {completedCount}
              <span className="text-xl font-bold text-ink/40"> / {totalLessons}</span>
            </p>
          </Card>
          <Card className="text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-ink/50">
              Stars earned
            </p>
            <p className="mt-2 text-4xl font-extrabold text-accent-600">
              ⭐ {totalStars}
              <span className="text-xl font-bold text-ink/40"> / {maxStars}</span>
            </p>
          </Card>
        </div>

        {/* Placement results */}
        <Card>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-ink/50">
            Placement test
          </h3>
          {placement ? (
            <>
              <p className="mt-1 text-xl font-bold text-ink">
                Placed at{" "}
                <span className="text-brand-700">
                  {placement.level} · {LEVEL_LABELS[placement.level]}
                </span>
              </p>
              <div className="mt-4 space-y-3">
                {SKILLS.map((s) => {
                  const value = scoreForSkill(placement.score, s.id);
                  return (
                    <div key={s.id}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-ink">
                          {s.emoji} {s.label}
                        </span>
                        <span className="font-bold text-brand-700">{value}%</span>
                      </div>
                      <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-sand-200">
                        <div
                          className="h-full rounded-full bg-brand-500 transition-[width] duration-500 ease-out"
                          style={{ width: `${clampPct(value)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="mt-1 text-ink/60">
              You haven&apos;t taken the placement test yet.
            </p>
          )}
        </Card>

        {/* Sign out */}
        <Card className="flex items-center justify-between">
          <div>
            <p className="font-bold text-ink">Sign out</p>
            <p className="text-sm text-ink/60">You can sign back in anytime.</p>
          </div>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-sand-200 bg-white px-5 py-2.5 font-semibold text-ink transition-all hover:bg-sand-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 cursor-pointer"
            >
              Sign out
            </button>
          </form>
        </Card>
      </section>
    </main>
  );
}

function scoreForSkill(score: PlacementScore, skill: Skill): number {
  const raw = score[skill];
  return Number.isFinite(raw) ? Math.round(raw) : 0;
}

function clampPct(value: number): number {
  return Math.min(100, Math.max(0, value));
}
