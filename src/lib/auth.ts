// Auth + profile helpers used across server components, actions, and route
// handlers. Encodes the onboarding flow gates:
//   1. Must be signed in            → else /login
//   2. Must have picked a variety    → else /onboarding
//   3. Must have done placement test → else /placement
// A `profiles` row is created automatically on signup by a DB trigger
// (see migration 0001), so a signed-in user always has a profile.

import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createServerSupabase } from "./supabase-server";
import type { Profile } from "./types";

export async function getOptionalUser(): Promise<User | null> {
  const sb = await createServerSupabase();
  const { data, error } = await sb.auth.getUser();
  if (error) return null;
  return data.user ?? null;
}

export async function requireUser(): Promise<User> {
  const user = await getOptionalUser();
  if (!user) redirect("/login");
  return user;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const sb = await createServerSupabase();
  const { data, error } = await sb
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (error || !data) return null;
  return data as Profile;
}

export interface ProfileContext {
  user: User;
  profile: Profile;
}

// Signed in + has a profile row. Redirects to /login or /onboarding.
export async function requireProfile(): Promise<ProfileContext> {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  if (!profile) redirect("/onboarding");
  return { user, profile };
}

// Signed in, onboarded, and placement complete — the gate for /learn.
// Redirects step-by-step to wherever the user left off.
export async function requireReadyProfile(): Promise<ProfileContext> {
  const ctx = await requireProfile();
  if (!ctx.profile.onboarded) redirect("/onboarding");
  if (!ctx.profile.placement_done) redirect("/placement");
  return ctx;
}
