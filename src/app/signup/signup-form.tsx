"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { Button } from "@/components/ui/Button";

const inputClass =
  "w-full rounded-xl border-2 border-sand-200 bg-white px-4 py-2.5 text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-brand-400 focus-visible:ring-2 focus-visible:ring-brand-400/40";
const labelClass = "block text-sm font-semibold text-ink";

export function SignupForm() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const name = displayName.trim();
    if (name.length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }
    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const sb = createBrowserSupabase();
      const { data, error: signUpError } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { display_name: name } },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.push("/onboarding");
        router.refresh();
        return;
      }

      // No session means email confirmation is required.
      setCheckEmail(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  if (checkEmail) {
    return (
      <div className="animate-pop text-center">
        <div className="text-5xl">📬</div>
        <h2 className="mt-4 text-xl font-bold text-ink">Check your email</h2>
        <p className="mt-2 text-ink/60">
          We sent a confirmation link to{" "}
          <span className="font-semibold text-ink">{email.trim()}</span>. Confirm it,
          then log in to continue.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl border-b-4 border-brand-800 bg-brand-600 px-7 py-3.5 text-lg font-semibold text-white shadow-sm transition-all hover:bg-brand-700 active:translate-y-1 active:border-b-0"
        >
          Go to log in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label className={labelClass} htmlFor="display_name">
          Your name
        </label>
        <input
          id="display_name"
          name="display_name"
          type="text"
          autoComplete="name"
          className={inputClass}
          placeholder="Layla"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          disabled={loading}
        />
      </div>

      <div className="space-y-1.5">
        <label className={labelClass} htmlFor="email">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          className={inputClass}
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={loading}
        />
      </div>

      <div className="space-y-1.5">
        <label className={labelClass} htmlFor="password">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          className={inputClass}
          placeholder="At least 6 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={loading}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="animate-shake rounded-xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={loading}>
        {loading ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}
