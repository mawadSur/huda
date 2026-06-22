"use server";

import { redirect } from "next/navigation";
import { createServerSupabase } from "@/lib/supabase-server";
import { VARIETIES } from "@/lib/types";
import type { Variety } from "@/lib/types";

const VALID_VARIETIES = new Set<Variety>(VARIETIES.map((v) => v.id));

export interface CompleteOnboardingInput {
  variety: string;
  displayName: string;
}

export interface CompleteOnboardingResult {
  error: string;
}

// Persists the learner's chosen variety + display name, marks them onboarded,
// then sends them into the placement test. On success this redirects and does
// not return; on validation/DB failure it returns an error for the client.
export async function completeOnboarding(
  input: CompleteOnboardingInput,
): Promise<CompleteOnboardingResult> {
  const variety = input.variety as Variety;
  if (!VALID_VARIETIES.has(variety)) {
    return { error: "Please pick a variety of Arabic to study." };
  }

  const displayName = input.displayName.trim();
  if (displayName.length < 2) {
    return { error: "Please enter your name (at least 2 characters)." };
  }
  if (displayName.length > 60) {
    return { error: "That name is a bit too long — keep it under 60 characters." };
  }

  const sb = await createServerSupabase();
  const {
    data: { user },
    error: userError,
  } = await sb.auth.getUser();

  if (userError || !user) {
    redirect("/login");
  }

  const { error: updateError } = await sb
    .from("profiles")
    .update({ variety, display_name: displayName, onboarded: true })
    .eq("id", user.id);

  if (updateError) {
    return { error: "We couldn't save your choices. Please try again." };
  }

  redirect("/placement");
}
