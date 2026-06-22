// Per-variety guidance injected into AI generation prompts so the placement
// test and lessons match the Arabic the learner chose. Both generators import
// varietyGuidance() to stay consistent.

import type { Variety } from "./types";

const GUIDANCE: Record<Variety, string> = {
  msa: `Modern Standard Arabic (الفصحى). Use formal, standardized vocabulary and grammar — the Arabic of news, books, and formal speech. Use full case-ending awareness but keep beginner content simple. Provide harakat (short-vowel diacritics) on all Arabic words at A0–A1.`,
  egyptian: `Egyptian Arabic (المصري) as spoken in Cairo. Use everyday colloquial vocabulary and pronunciation (e.g. "إزيك" for "how are you", "عايز" for "want"). Prefer spoken-dialect forms over MSA. Provide harakat on Arabic words at A0–A1.`,
  levantine: `Levantine Arabic (الشامي) as spoken in Syria, Lebanon, Jordan, and Palestine. Use everyday colloquial vocabulary (e.g. "كيفك" for "how are you", "بدي" for "want"). Prefer spoken-dialect forms over MSA. Provide harakat on Arabic words at A0–A1.`,
  gulf: `Gulf Arabic (الخليجي) as spoken across Saudi Arabia, the UAE, Kuwait, and Qatar. Use everyday colloquial vocabulary (e.g. "شلونك" for "how are you", "أبغى/أبي" for "want"). Prefer spoken-dialect forms over MSA. Provide harakat on Arabic words at A0–A1.`,
};

export function varietyGuidance(variety: Variety): string {
  return GUIDANCE[variety] ?? GUIDANCE.msa;
}
