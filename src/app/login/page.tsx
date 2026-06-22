import { redirect } from "next/navigation";
import Link from "next/link";
import { getOptionalUser } from "@/lib/auth";
import { Logo } from "@/components/ui/Logo";
import { Card } from "@/components/ui/Card";
import { ArabicText } from "@/components/ArabicText";
import { LoginForm } from "./login-form";

// Reads the session to redirect signed-in users — must render dynamically.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Log in · Huda",
};

interface LoginPageProps {
  searchParams: Promise<{ next?: string | string[] }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getOptionalUser();
  if (user) redirect("/learn");

  const params = await searchParams;
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next;
  // Only allow internal, same-site paths to prevent open redirects.
  const next =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : undefined;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6 py-12">
      <div className="w-full max-w-md animate-rise">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo />
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-ink">
            Welcome back
          </h1>
          <p className="mt-2 text-ink/60">Log in to keep your streak going.</p>
          <ArabicText size="lg" className="mt-4 text-brand-600">
            مَرْحَبًا بِعَوْدَتِك
          </ArabicText>
        </div>

        <Card>
          <LoginForm next={next} />
        </Card>

        <p className="mt-6 text-center text-sm text-ink/60">
          New to Huda?{" "}
          <Link href="/signup" className="font-semibold text-brand-700 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}
