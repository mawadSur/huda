// AI-generated placement test. Asks Claude for nine multiple-choice questions
// (3 alphabet, 3 vocab, 3 grammar) spanning A0→B1, validates/normalizes the
// model output, and caches the result per variety so we don't pay to
// regenerate the same test. Returns whatever survives validation — if the
// model misbehaves and only some questions are usable, the test is still
// shorter but valid.

import { generateArray } from "../ai";
import { getCached, setCached } from "../content-cache";
import { varietyGuidance } from "../variety-guide";
import { LEVELS, SKILLS } from "../types";
import type {
  Level,
  PlacementQuestion,
  PlacementTest,
  Skill,
  Variety,
} from "../types";

const VALID_SKILLS = new Set<Skill>(SKILLS.map((s) => s.id));
const VALID_LEVELS = new Set<Level>(LEVELS);

function cacheKey(variety: Variety): string {
  return `placement:${variety}`;
}

const SYSTEM = `You are an expert Arabic-language assessment designer building an adaptive placement test for absolute beginners through intermediate learners. You write precise, unambiguous multiple-choice questions with exactly one correct answer. You always respond with valid JSON only — no prose, no markdown fences.`;

function buildUserPrompt(variety: Variety): string {
  return `Write a placement test for a learner studying this Arabic variety:

${varietyGuidance(variety)}

Produce EXACTLY 9 multiple-choice questions as a JSON array. The mix must be:
- 3 questions with "skill": "alphabet" (reading letters/words, harakat, sounds)
- 3 questions with "skill": "vocab" (meaning of common words/phrases)
- 3 questions with "skill": "grammar" (gender, plurals, pronouns, sentence structure)

Across all 9, span difficulty from easy to hard using "level":
- roughly the first questions of each skill at "A0"/"A1" (very easy: identify a letter, a greeting),
- middle ones at "A2",
- the hardest at "B1".

Each question object MUST have exactly these fields:
{
  "id": "string — a unique kebab-case slug, e.g. \\"alphabet-a0-letter-baa\\"",
  "skill": "alphabet" | "vocab" | "grammar",
  "level": "A0" | "A1" | "A2" | "B1",
  "prompt": "English instruction telling the learner what to do",
  "arabic": "Arabic stimulus to display, WITH harakat (optional — omit if the question is purely English)",
  "transliteration": "Latin transliteration of the arabic field (optional)",
  "choices": ["four", "answer", "options", "here"],
  "answerIndex": 0
}

Rules:
- "choices" MUST contain exactly 4 strings. Choices can be English meanings or Arabic options, whichever fits the question.
- "answerIndex" is the 0-based index (0–3) of the correct choice.
- Exactly one choice is correct; the other three are plausible distractors.
- Keep prompts and choices concise. Use real, natural ${variety === "msa" ? "Modern Standard" : variety} Arabic.

Return ONLY the JSON array of 9 objects.`;
}

// Coerce one raw model item into a validated PlacementQuestion, or null if it
// can't be salvaged.
function normalize(raw: unknown, index: number): PlacementQuestion | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;

  const skill = r.skill;
  if (typeof skill !== "string" || !VALID_SKILLS.has(skill as Skill)) return null;

  const level = r.level;
  if (typeof level !== "string" || !VALID_LEVELS.has(level as Level)) return null;

  const prompt = typeof r.prompt === "string" ? r.prompt.trim() : "";
  if (!prompt) return null;

  const choicesRaw = r.choices;
  if (!Array.isArray(choicesRaw)) return null;
  const choices = choicesRaw
    .filter((c): c is string => typeof c === "string")
    .map((c) => c.trim())
    .filter((c) => c.length > 0);
  if (choices.length !== 4) return null;

  const answerIndex = r.answerIndex;
  if (
    typeof answerIndex !== "number" ||
    !Number.isInteger(answerIndex) ||
    answerIndex < 0 ||
    answerIndex > 3
  ) {
    return null;
  }

  const id =
    typeof r.id === "string" && r.id.trim().length > 0
      ? r.id.trim()
      : `${skill}-${level}-${index}`.toLowerCase();

  const arabic =
    typeof r.arabic === "string" && r.arabic.trim().length > 0
      ? r.arabic.trim()
      : undefined;
  const transliteration =
    typeof r.transliteration === "string" && r.transliteration.trim().length > 0
      ? r.transliteration.trim()
      : undefined;

  return {
    id,
    skill: skill as Skill,
    level: level as Level,
    prompt,
    ...(arabic ? { arabic } : {}),
    ...(transliteration ? { transliteration } : {}),
    choices,
    answerIndex,
  };
}

// Drop duplicate ids (the model occasionally repeats a slug); keep the first.
function dedupeById(questions: PlacementQuestion[]): PlacementQuestion[] {
  const seen = new Set<string>();
  const out: PlacementQuestion[] = [];
  for (const q of questions) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    out.push(q);
  }
  return out;
}

export async function generatePlacementTest(
  variety: Variety,
): Promise<PlacementTest> {
  const key = cacheKey(variety);

  const cached = await getCached<PlacementTest>(key);
  if (cached && Array.isArray(cached.questions) && cached.questions.length > 0) {
    return cached;
  }

  const raw = await generateArray<unknown>({
    system: SYSTEM,
    user: buildUserPrompt(variety),
    maxTokens: 3000,
    temperature: 0.5,
  });

  const questions = dedupeById(
    raw
      .map((item, i) => normalize(item, i))
      .filter((q): q is PlacementQuestion => q !== null),
  );

  const test: PlacementTest = { questions };

  // Only cache a test that's actually usable. Fewer than 6 valid questions is
  // still returned to the caller, but not cached, so a future request can try
  // for a better generation.
  if (questions.length >= 6) {
    await setCached(key, test);
  }

  return test;
}
