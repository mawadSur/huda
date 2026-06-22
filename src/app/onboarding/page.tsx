import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { Logo } from "@/components/ui/Logo";
import { OnboardingForm } from "./onboarding-form";

// Gated on the user's session/profile — render dynamically, never prerender.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Set up your account · Huda",
};

export default async function OnboardingPage() {
  const { profile } = await requireProfile();

  if (profile.onboarded) {
    redirect(profile.placement_done ? "/learn" : "/placement");
  }

  return (
    <main className="flex min-h-screen flex-col items-center px-6 py-12">
      <div className="w-full max-w-2xl animate-rise">
        <div className="flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
            Let&apos;s set you up
          </h1>
          <p className="mt-2 max-w-md text-ink/60">
            Choose the Arabic you want to learn and confirm your name. You can
            change this later in settings.
          </p>
        </div>

        <div className="mt-10">
          <OnboardingForm initialName={profile.display_name ?? ""} />
        </div>
      </div>
    </main>
  );
}
