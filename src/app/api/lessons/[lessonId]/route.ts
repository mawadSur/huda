// GET /api/lessons/[lessonId] — returns AI-generated LessonContent for the
// signed-in user's chosen variety. Gated by auth, a valid lesson id, the
// Anthropic key being configured, and a per-user rate limit.

import { NextResponse } from "next/server";
import { getOptionalUser, getProfile } from "@/lib/auth";
import { getLesson } from "@/lib/curriculum";
import { generateLesson } from "@/lib/generators/lesson-gen";
import { anthropicConfigured } from "@/lib/env";
import { allowAiRequest } from "@/lib/ratelimit";
import { log } from "@/lib/log";
import type { Variety } from "@/lib/types";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ lessonId: string }> },
) {
  const { lessonId } = await ctx.params;

  const user = await getOptionalUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const lesson = getLesson(lessonId);
  if (!lesson) {
    return NextResponse.json({ error: "Lesson not found." }, { status: 404 });
  }

  if (!anthropicConfigured) {
    return NextResponse.json(
      { error: "Lesson content is unavailable right now." },
      { status: 503 },
    );
  }

  const allowed = await allowAiRequest(user.id);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests — take a short break and try again." },
      { status: 429 },
    );
  }

  try {
    const profile = await getProfile(user.id);
    const variety: Variety = profile?.variety ?? "msa";
    const content = await generateLesson(lessonId, variety);
    return NextResponse.json(content);
  } catch (e) {
    log.error("lessons.route_failed", { lessonId, error: String(e) });
    return NextResponse.json(
      { error: "Couldn't build this lesson. Please try again." },
      { status: 500 },
    );
  }
}
