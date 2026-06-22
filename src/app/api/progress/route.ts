// Progress API — the lessons module POSTs here when a learner finishes a
// lesson. We record best score + stars, award XP (with a first-completion
// bonus), and advance the daily streak. GET returns a snapshot of the
// signed-in user's profile + per-lesson progress (handy for clients).

import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase-server";
import { getLesson } from "@/lib/curriculum";
import {
  starsForScore,
  XP_PER_CORRECT,
  XP_LESSON_COMPLETE_BONUS,
  type Level,
  type LessonStatus,
} from "@/lib/types";
import { computeStreak, todayUTC } from "@/lib/xp";
import { log } from "@/lib/log";

interface ProgressBody {
  lessonId?: unknown;
  correct?: unknown;
  total?: unknown;
}

function badRequest(message: string) {
  return NextResponse.json({ ok: false, error: message }, { status: 400 });
}

export async function POST(req: Request) {
  try {
    const user = await getOptionalUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    let body: ProgressBody;
    try {
      body = (await req.json()) as ProgressBody;
    } catch {
      return badRequest("invalid JSON body");
    }

    const lessonId = typeof body.lessonId === "string" ? body.lessonId : "";
    if (!lessonId || !getLesson(lessonId)) {
      return badRequest("unknown lessonId");
    }

    // Clamp the score inputs: non-negative, integral, correct never exceeds total.
    const rawCorrect = Number(body.correct);
    const rawTotal = Number(body.total);
    if (!Number.isFinite(rawCorrect) || !Number.isFinite(rawTotal)) {
      return badRequest("correct and total must be numbers");
    }
    const total = Math.max(0, Math.floor(rawTotal));
    if (total <= 0) {
      return badRequest("total must be greater than zero");
    }
    const correct = Math.min(total, Math.max(0, Math.floor(rawCorrect)));

    const score = Math.round((correct / total) * 100);
    const stars = starsForScore(score);

    const sb = await createServerSupabase();

    // Existing progress for this lesson (if any) — drives best-score keeping
    // and the first-completion bonus.
    const { data: existing, error: existingErr } = await sb
      .from("lesson_progress")
      .select("status, best_score, stars")
      .eq("user_id", user.id)
      .eq("lesson_id", lessonId)
      .maybeSingle();
    if (existingErr) {
      log.error("progress.read_existing_failed", { userId: user.id, lessonId, error: existingErr.message });
      return NextResponse.json({ ok: false, error: "failed to read progress" }, { status: 500 });
    }

    const existingStatus = (existing?.status ?? null) as LessonStatus | null;
    const existingBest = existing?.best_score ?? 0;
    const existingStars = existing?.stars ?? 0;
    const firstCompletion = !existing || existingStatus !== "completed";

    const earnedXp = correct * XP_PER_CORRECT + (firstCompletion ? XP_LESSON_COMPLETE_BONUS : 0);

    const nowIso = new Date().toISOString();

    const { error: upsertErr } = await sb.from("lesson_progress").upsert(
      {
        user_id: user.id,
        lesson_id: lessonId,
        status: "completed",
        best_score: Math.max(existingBest, score),
        stars: Math.max(existingStars, stars),
        completed_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: "user_id,lesson_id" },
    );
    if (upsertErr) {
      log.error("progress.upsert_failed", { userId: user.id, lessonId, error: upsertErr.message });
      return NextResponse.json({ ok: false, error: "failed to save progress" }, { status: 500 });
    }

    // Read the profile to compute new XP + streak.
    const { data: profile, error: profileErr } = await sb
      .from("profiles")
      .select("xp, streak, last_active_date, level")
      .eq("id", user.id)
      .maybeSingle();
    if (profileErr || !profile) {
      log.error("progress.read_profile_failed", {
        userId: user.id,
        error: profileErr?.message ?? "no profile",
      });
      return NextResponse.json({ ok: false, error: "failed to read profile" }, { status: 500 });
    }

    const today = todayUTC();
    const newStreak = computeStreak(profile.last_active_date ?? null, today, profile.streak ?? 0);
    const newXp = (profile.xp ?? 0) + earnedXp;
    const level = profile.level as Level;

    const { error: updateErr } = await sb
      .from("profiles")
      .update({ xp: newXp, streak: newStreak, last_active_date: today })
      .eq("id", user.id);
    if (updateErr) {
      log.error("progress.update_profile_failed", { userId: user.id, error: updateErr.message });
      return NextResponse.json({ ok: false, error: "failed to update profile" }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      score,
      stars,
      earnedXp,
      totalXp: newXp,
      streak: newStreak,
      level,
      firstCompletion,
    });
  } catch (err) {
    log.error("progress.post_unhandled", { error: err instanceof Error ? err.message : String(err) });
    return NextResponse.json({ ok: false, error: "internal error" }, { status: 500 });
  }
}

export async function GET() {
  try {
    const user = await getOptionalUser();
    if (!user) {
      return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
    }

    const sb = await createServerSupabase();

    const [{ data: profile, error: profileErr }, { data: rows, error: rowsErr }] = await Promise.all([
      sb.from("profiles").select("xp, streak, level").eq("id", user.id).maybeSingle(),
      sb
        .from("lesson_progress")
        .select("lesson_id, status, best_score, stars")
        .eq("user_id", user.id),
    ]);

    if (profileErr || !profile) {
      log.error("progress.get_profile_failed", {
        userId: user.id,
        error: profileErr?.message ?? "no profile",
      });
      return NextResponse.json({ ok: false, error: "failed to read profile" }, { status: 500 });
    }
    if (rowsErr) {
      log.error("progress.get_rows_failed", { userId: user.id, error: rowsErr.message });
      return NextResponse.json({ ok: false, error: "failed to read progress" }, { status: 500 });
    }

    const lessons: Record<string, { status: LessonStatus; best_score: number; stars: number }> = {};
    for (const row of rows ?? []) {
      lessons[row.lesson_id] = {
        status: row.status as LessonStatus,
        best_score: row.best_score ?? 0,
        stars: row.stars ?? 0,
      };
    }

    return NextResponse.json({
      profile: {
        xp: profile.xp ?? 0,
        streak: profile.streak ?? 0,
        level: profile.level as Level,
      },
      lessons,
    });
  } catch (err) {
    log.error("progress.get_unhandled", { error: err instanceof Error ? err.message : String(err) });
    return NextResponse.json({ ok: false, error: "internal error" }, { status: 500 });
  }
}
