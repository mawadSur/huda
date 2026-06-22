// Vitest config for Huda. Tests run in-process with mocked Supabase and
// mocked Anthropic — they cover pure logic (XP/streak math, placement
// scoring, curriculum integrity, AI-JSON parsing) rather than network.
//
// pool=forks isolates each test file in its own worker so a vi.mock in one
// file can't bleed into another.

import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    pool: "forks",
    isolate: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
