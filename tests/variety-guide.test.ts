import { describe, it, expect } from "vitest";
import { varietyGuidance } from "@/lib/variety-guide";
import { VARIETIES } from "@/lib/types";
import type { Variety } from "@/lib/types";

describe("varietyGuidance", () => {
  it("returns a non-empty string for every known variety", () => {
    for (const { id } of VARIETIES) {
      const guidance = varietyGuidance(id);
      expect(typeof guidance).toBe("string");
      expect(guidance.length).toBeGreaterThan(0);
    }
  });

  it("returns distinct guidance for each variety", () => {
    const guidances = VARIETIES.map((v) => varietyGuidance(v.id));
    const unique = new Set(guidances);
    expect(unique.size).toBe(VARIETIES.length);
  });

  it("falls back to MSA guidance for an unknown variety", () => {
    // The fallback path `?? GUIDANCE.msa` is the documented guard rail.
    const unknown = varietyGuidance("klingon" as Variety);
    const msa = varietyGuidance("msa");
    expect(unknown).toBe(msa);
  });

  it("msa guidance mentions Modern Standard or الفصحى", () => {
    const g = varietyGuidance("msa");
    expect(g).toMatch(/Modern Standard|الفصحى/);
  });

  it("egyptian guidance mentions Egyptian or المصري", () => {
    const g = varietyGuidance("egyptian");
    expect(g).toMatch(/Egyptian|المصري/);
  });
});
