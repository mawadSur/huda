import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { ArabicText } from "@/components/ArabicText";
import { SKILLS, VARIETIES } from "@/lib/types";

export default function Home() {
  return (
    <main className="min-h-screen">
      {/* Nav */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-3">
          <ButtonLink href="/login" variant="ghost" size="sm">
            Log in
          </ButtonLink>
          <ButtonLink href="/signup" variant="primary" size="sm">
            Get started
          </ButtonLink>
        </nav>
      </header>

      {/* Hero */}
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-6 py-16 md:grid-cols-2 md:py-24">
        <div className="animate-rise">
          <span className="inline-block rounded-full bg-brand-100 px-3 py-1 text-sm font-semibold text-brand-700">
            AI-powered · adapts to you
          </span>
          <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-ink md:text-6xl">
            Learn Arabic the way it{" "}
            <span className="text-brand-600">sticks</span> — through play.
          </h1>
          <p className="mt-5 max-w-md text-lg text-ink/70">
            Take a 2-minute placement test, then master the alphabet, vocabulary,
            and grammar with bite-sized games tuned to your level.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/signup" size="lg">
              Start learning — it&apos;s free
            </ButtonLink>
            <ButtonLink href="/login" variant="secondary" size="lg">
              I have an account
            </ButtonLink>
          </div>
        </div>

        {/* Arabic flashcard mock */}
        <div className="flex justify-center">
          <div className="w-full max-w-sm rotate-1 rounded-3xl border border-sand-200 bg-white p-8 shadow-xl">
            <div className="text-center">
              <ArabicText size="3xl" className="text-brand-700">
                مَرْحَبًا
              </ArabicText>
              <p className="mt-3 text-sm font-medium uppercase tracking-wide text-ink/40">
                marḥaban
              </p>
              <p className="mt-1 text-2xl font-bold text-ink">Hello 👋</p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-brand-50 py-3 text-center text-sm font-semibold text-brand-700">
                Hello
              </div>
              <div className="rounded-xl bg-sand-100 py-3 text-center text-sm font-semibold text-ink/50">
                Goodbye
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* What you learn */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-center text-2xl font-bold text-ink">What you&apos;ll learn</h2>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {SKILLS.map((s) => (
            <div key={s.id} className="rounded-2xl border border-sand-200 bg-white p-6 text-center shadow-sm">
              <div className="text-4xl">{s.emoji}</div>
              <h3 className="mt-3 text-lg font-bold text-ink">{s.label}</h3>
            </div>
          ))}
        </div>
      </section>

      {/* Varieties */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-center text-2xl font-bold text-ink">
          Choose your Arabic
        </h2>
        <p className="mt-2 text-center text-ink/60">
          Modern Standard or a spoken dialect — your call.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {VARIETIES.map((v) => (
            <div key={v.id} className="rounded-2xl border border-sand-200 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-brand-700">{v.label}</h3>
              <p className="mt-1 text-sm text-ink/60">{v.blurb}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="rounded-3xl bg-brand-600 px-8 py-14 text-center text-white">
          <h2 className="text-3xl font-extrabold">Your first lesson is waiting</h2>
          <p className="mx-auto mt-3 max-w-md text-white/80">
            Join Huda and start reading Arabic today.
          </p>
          <ButtonLink href="/signup" variant="accent" size="lg" className="mt-8">
            Create your free account
          </ButtonLink>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-6 py-10 text-center text-sm text-ink/40">
        <Logo className="justify-center" />
        <p className="mt-3">Built with Next.js + Claude. هدى — guidance.</p>
      </footer>
    </main>
  );
}
