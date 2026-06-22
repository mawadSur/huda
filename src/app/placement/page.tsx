// Placement test page (server component). Enforces the onboarding gate:
//   not signed in / no profile → handled by requireProfile (/login, /onboarding)
//   not onboarded              → /onboarding
//   already placed             → /learn
// Otherwise it renders the interactive client that fetches and runs the test.

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { PlacementClient } from "./placement-client";

// Gated on the user's session/profile — render dynamically, never prerender.
export const dynamic = "force-dynamic";

export default async function PlacementPage() {
  const { profile } = await requireProfile();

  if (!profile.onboarded) redirect("/onboarding");
  if (profile.placement_done) redirect("/learn");

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col px-6 py-10">
      <PlacementClient />
    </main>
  );
}
