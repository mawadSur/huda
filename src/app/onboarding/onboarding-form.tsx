"use client";

import { useState, useTransition } from "react";
import { VARIETIES } from "@/lib/types";
import type { Variety } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { ArabicText } from "@/components/ArabicText";
import { completeOnboarding } from "./actions";

// A short Arabic flourish per variety, purely decorative on the cards.
const VARIETY_ACCENT: Record<Variety, string> = {
  msa: "الفُصْحَى",
  egyptian: "مصري",
  levantine: "شامي",
  gulf: "خليجي",
};

const inputClass =
  "w-full rounded-xl border-2 border-sand-200 bg-white px-4 py-2.5 text-ink outline-none transition-colors placeholder:text-ink/30 focus:border-brand-400 focus-visible:ring-2 focus-visible:ring-brand-400/40";

export function OnboardingForm({ initialName }: { initialName: string }) {
  const [variety, setVariety] = useState<Variety | null>(null);
  const [displayName, setDisplayName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!variety) {
      setError("Pick a variety of Arabic to continue.");
      return;
    }
    const name = displayName.trim();
    if (name.length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }

    startTransition(async () => {
      const result = await completeOnboarding({ variety, displayName: name });
      // A successful action redirects, so we only reach here on error.
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <fieldset disabled={isPending} className="space-y-3">
        <legend className="text-lg font-bold text-ink">
          Which Arabic do you want to learn?
        </legend>
        <div className="grid gap-4 sm:grid-cols-2">
          {VARIETIES.map((v) => {
            const selected = variety === v.id;
            return (
              <button
                key={v.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setVariety(v.id)}
                className={`group relative rounded-2xl border-2 bg-white p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 ${
                  selected
                    ? "border-brand-500 ring-2 ring-brand-400 shadow-md animate-pop"
                    : "border-sand-200"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3
                    className={`font-bold ${
                      selected ? "text-brand-700" : "text-ink"
                    }`}
                  >
                    {v.label}
                  </h3>
                  <ArabicText
                    size="md"
                    className={selected ? "text-brand-500" : "text-ink/30"}
                  >
                    {VARIETY_ACCENT[v.id]}
                  </ArabicText>
                </div>
                <p className="mt-2 text-sm text-ink/60">{v.blurb}</p>
                {selected && (
                  <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                    ✓ Selected
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset disabled={isPending} className="space-y-1.5">
        <label htmlFor="display_name" className="text-lg font-bold text-ink">
          What should we call you?
        </label>
        <input
          id="display_name"
          name="display_name"
          type="text"
          autoComplete="name"
          className={inputClass}
          placeholder="Your name"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
        />
      </fieldset>

      {error && (
        <p
          role="alert"
          className="animate-shake rounded-xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700"
        >
          {error}
        </p>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={isPending}>
        {isPending ? "Saving…" : "Continue to placement test"}
      </Button>
    </form>
  );
}
