import { redirect } from "next/navigation";
import Link from "next/link";
import { getOptionalUser } from "@/lib/auth";
import { Logo } from "@/components/ui/Logo";
import { Card } from "@/components/ui/Card";
import { ArabicText } from "@/components/ArabicText";
import { SignupForm } from "./signup-form";

// Reads the session to redirect signed-in users — must render dynamically.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Sign up · Huda",
};

export default async function SignupPage() {
  const user = await getOptionalUser();
  if (user) redirect("/onboarding");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-md animate-rise">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-ink">
            Start learning Arabic
          </h1>
          <p className="mt-2 text-ink/60">
            Create your free account — your first lesson is moments away.
          </p>
          <ArabicText size="lg" className="mt-4 text-brand-600">
            أَهْلاً وَسَهْلاً
          </ArabicText>
        </div>

        <Card>
          <SignupForm />
        </Card>

        <p className="mt-6 text-center text-sm text-ink/60">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-brand-700 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </main>
  );
}
