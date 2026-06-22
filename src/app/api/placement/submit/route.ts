// POST /api/placement/submit
// Body: PlacementSubmission. Scores it server-side (re-derives the level from
// the answers rather than trusting a client-supplied level), records a
// placement_results row, and flips the profile to placed.
//
// Note: for v1 we trust the client's per-answer `correct` booleans, since the
// client already received `answerIndex` for placement questions and scoring is
// not security-sensitive. The level is always recomputed here from those
// booleans via scorePlacement — the client never dictates the level.

import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase-server";
import { scorePlacement } from "@/lib/placement";
import { SKILLS, LEVELS } from "@/lib/types";
import type { PlacementSubmission, Skill, Level } from "@/lib/types";
import { log } from "@/lib/log";

const VALID_SKILLS = new Set<Skill>(SKILLS.map((s) => s.id));
const VALID_LEVELS = new Set<Level>(LEVELS);

// Narrow an unknown body to a PlacementSubmission, or null if malformed.
function parseSubmission(body: unknown): PlacementSubmission | null {
  if (typeof body !== "object" || body === null) return null;
  const answers = (body as Record<string, unknown>).answers;
  if (!Array.isArray(answers)) return null;

  for (const a of answers) {
    if (typeof a !== "object" || a === null) return null;
    const rec = a as Record<string, unknown>;
    if (typeof rec.questionId !== "string") return null;
    if (typeof rec.skill !== "string" || !VALID_SKILLS.has(rec.skill as Skill)) {
      return null;
    }
    if (typeof rec.level !== "string" || !VALID_LEVELS.has(rec.level as Level)) {
      return null;
    }
    if (typeof rec.correct !== "boolean") return null;
  }

  return { answers } as PlacementSubmission;
}

export async function POST(req: Request) {
  const user = await getOptionalUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const submission = parseSubmission(body);
  if (!submission) {
    return NextResponse.json(
      { error: "Malformed placement submission" },
      { status: 400 },
    );
  }

  const { level, score } = scorePlacement(submission);

  try {
    const sb = await createServerSupabase();

    const { error: insertError } = await sb
      .from("placement_results")
      .insert({ user_id: user.id, level, score });
    if (insertError) throw insertError;

    const { error: updateError } = await sb
      .from("profiles")
      .update({ level, placement_done: true })
      .eq("id", user.id);
    if (updateError) throw updateError;

    return NextResponse.json({ ok: true, level, score });
  } catch (e) {
    log.error("placement.submit_failed", {
      userId: user.id,
      error: String(e),
    });
    return NextResponse.json(
      { error: "Could not save your results. Please try again." },
      { status: 500 },
    );
  }
}
