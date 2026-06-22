// POST /api/placement/generate
// Returns an AI-generated placement test for the signed-in user's variety.
// Gated by auth, an AI-configured check, and a per-user rate limit.

import { NextResponse } from "next/server";
import { getOptionalUser, getProfile } from "@/lib/auth";
import { anthropicConfigured } from "@/lib/env";
import { allowAiRequest } from "@/lib/ratelimit";
import { generatePlacementTest } from "@/lib/generators/placement-gen";
import { log } from "@/lib/log";

export async function POST() {
  const user = await getOptionalUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!anthropicConfigured) {
    return NextResponse.json({ error: "AI not configured" }, { status: 503 });
  }

  const allowed = await allowAiRequest(user.id);
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      { status: 429 },
    );
  }

  try {
    const profile = await getProfile(user.id);
    const variety = profile?.variety ?? "msa";
    const test = await generatePlacementTest(variety);
    return NextResponse.json(test);
  } catch (e) {
    log.error("placement.generate_failed", {
      userId: user.id,
      error: String(e),
    });
    return NextResponse.json(
      { error: "Could not build your placement test. Please try again." },
      { status: 500 },
    );
  }
}
