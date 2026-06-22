// /learn/[lessonId] — the game screen. Gates on a ready profile, validates the
// lesson id, then hands off to the client-side game engine.

import { notFound } from "next/navigation";
import { requireReadyProfile } from "@/lib/auth";
import { getLesson } from "@/lib/curriculum";
import { LessonClient } from "./lesson-client";

// Gated on the user's session — render dynamically, never prerender at build.
export const dynamic = "force-dynamic";

export default async function LessonPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  await requireReadyProfile();
  const { lessonId } = await params;
  const lesson = getLesson(lessonId);
  if (!lesson) notFound();

  return (
    <main className="min-h-screen bg-sand-50">
      <LessonClient lesson={lesson} />
    </main>
  );
}
