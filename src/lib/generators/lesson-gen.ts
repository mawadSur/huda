// AI lesson-content generator. Given a lesson id + variety, looks up the
// static Lesson, returns cached content if present, otherwise asks Claude for
// a set of game questions appropriate to the skill, validates/normalizes each
// question by its kind (dropping malformed ones), and caches the result.
//
// Cache key: `lesson:${variety}:${lessonId}`.

import type {
  GameQuestion,
  Lesson,
  LessonContent,
  Variety,
} from "@/lib/types";
import { getLesson } from "@/lib/curriculum";
import { generateObject } from "@/lib/ai";
import { getCached, setCached } from "@/lib/content-cache";
import { varietyGuidance } from "@/lib/variety-guide";
import { log } from "@/lib/log";

const MIN_VALID_QUESTIONS = 5;

export async function generateLesson(
  lessonId: string,
  variety: Variety,
): Promise<LessonContent> {
  const lesson = getLesson(lessonId);
  if (!lesson) throw new Error(`Unknown lesson: ${lessonId}`);

  const cacheKey = `lesson:${variety}:${lessonId}`;
  const cached = await getCached<LessonContent>(cacheKey);
  if (cached && Array.isArray(cached.questions) && cached.questions.length >= MIN_VALID_QUESTIONS) {
    return cached;
  }

  const { system, user } = buildPrompt(lesson, variety);

  let raw: { lessonId?: unknown; title?: unknown; intro?: unknown; questions?: unknown };
  try {
    raw = await generateObject<typeof raw>({ system, user, maxTokens: 3200, temperature: 0.7 });
  } catch (e) {
    log.error("lesson_gen.ai_failed", { lessonId, variety, error: String(e) });
    throw e;
  }

  const rawQuestions = Array.isArray(raw.questions) ? raw.questions : [];
  const questions: GameQuestion[] = [];
  for (const q of rawQuestions) {
    const normalized = normalizeQuestion(q, questions.length);
    if (normalized) questions.push(normalized);
  }

  if (questions.length < MIN_VALID_QUESTIONS) {
    log.warn("lesson_gen.too_few_valid", {
      lessonId,
      variety,
      got: questions.length,
      need: MIN_VALID_QUESTIONS,
    });
    throw new Error(
      `Lesson generation produced only ${questions.length} valid questions (need ${MIN_VALID_QUESTIONS}).`,
    );
  }

  const content: LessonContent = {
    lessonId,
    variety,
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : lesson.title,
    intro:
      typeof raw.intro === "string" && raw.intro.trim()
        ? raw.intro.trim()
        : lesson.subtitle,
    questions,
  };

  await setCached(cacheKey, content);
  return content;
}

// ---------------------------------------------------------------------------
// Prompt construction
// ---------------------------------------------------------------------------

function buildPrompt(lesson: Lesson, variety: Variety): { system: string; user: string } {
  const guidance = varietyGuidance(variety);
  const harakatNote =
    lesson.level === "A0" || lesson.level === "A1"
      ? "ALWAYS include full harakat (short-vowel diacritics) on every Arabic word."
      : "Include harakat where it aids reading; not strictly required at this level.";

  const system = [
    "You are an expert Arabic curriculum designer building bite-sized, gamified lessons (Duolingo-style).",
    "Write engaging, encouraging, accurate content for absolute-beginner-to-intermediate learners.",
    guidance,
    harakatNote,
    "English prompts must be clear and friendly. Transliterations use simple Latin script (no IPA).",
    "Return ONLY valid JSON matching the requested shape — no prose, no markdown fences.",
  ].join("\n");

  const user = [
    `Create the content for this lesson:`,
    `- Skill: ${lesson.skill}`,
    `- Level: ${lesson.level}`,
    `- Title: ${lesson.title}`,
    `- Subtitle: ${lesson.subtitle}`,
    ``,
    `Produce 8-10 game questions appropriate to the skill:`,
    skillRecipe(lesson.skill),
    ``,
    `Return a JSON object with EXACTLY this shape:`,
    `{`,
    `  "lessonId": "${lesson.id}",`,
    `  "title": "<short English title>",`,
    `  "intro": "<1-2 sentence friendly English intro>",`,
    `  "questions": [ <8-10 question objects> ]`,
    `}`,
    ``,
    `Each question object MUST be one of these exact shapes (set "kind" accordingly):`,
    QUESTION_SHAPES,
    ``,
    `Rules: every "prompt" is an English instruction. Provide "explanation" (English) wherever`,
    `it helps the learner. For "answerIndex" use a 0-based index into "choices" (give 3-4 choices).`,
    `For "match", give 3-5 pairs (left = Arabic, right = English). For "arrange", "correctOrder"`,
    `is the list of 0-based indices into "tokens" that spells the correct sequence. For "type",`,
    `"accepted" lists every acceptable answer (transliteration and/or English).`,
  ].join("\n");

  return { system, user };
}

function skillRecipe(skill: Lesson["skill"]): string {
  switch (skill) {
    case "alphabet":
      return [
        `- Mostly "mcq" (show a letter, ask its sound/name).`,
        `- Some "match" (letter <-> its name).`,
        `- At least one "listen" (hear the letter/sound, pick it).`,
      ].join("\n");
    case "vocab":
      return [
        `- Begin with 2-3 "flashcard" entries to TEACH the words first.`,
        `- Then a mix of "mcq", "match", "listen", and "type" to practice them.`,
      ].join("\n");
    case "grammar":
      return [
        `- Mostly "mcq" (choose the correct form/word).`,
        `- Some "arrange" (build a correct sentence from tokens).`,
        `- At least one "type" (produce a short answer).`,
      ].join("\n");
  }
}

const QUESTION_SHAPES = [
  `{ "kind": "mcq", "id": "q1", "prompt": "...", "arabic": "...", "transliteration": "...", "choices": ["a","b","c","d"], "answerIndex": 0, "explanation": "..." }`,
  `{ "kind": "match", "id": "q2", "prompt": "...", "pairs": [ { "left": "Arabic", "right": "English" } ] }`,
  `{ "kind": "type", "id": "q3", "prompt": "...", "arabic": "...", "accepted": ["answer one","answer two"], "explanation": "..." }`,
  `{ "kind": "arrange", "id": "q4", "prompt": "...", "tokens": ["t0","t1","t2"], "correctOrder": [2,0,1], "explanation": "..." }`,
  `{ "kind": "listen", "id": "q5", "prompt": "...", "ttsText": "Arabic to speak", "transliteration": "...", "choices": ["a","b","c","d"], "answerIndex": 1 }`,
  `{ "kind": "flashcard", "id": "q6", "prompt": "...", "arabic": "Arabic", "transliteration": "...", "english": "English meaning" }`,
].join("\n");

// ---------------------------------------------------------------------------
// Validation / normalization — drop anything that doesn't satisfy its kind.
// ---------------------------------------------------------------------------

type Raw = Record<string, unknown>;

function asString(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

function asStringArray(v: unknown): string[] | null {
  if (!Array.isArray(v)) return null;
  const out: string[] = [];
  for (const item of v) {
    if (typeof item !== "string" || !item.trim()) return null;
    out.push(item.trim());
  }
  return out;
}

function asInt(v: unknown): number | null {
  return typeof v === "number" && Number.isInteger(v) ? v : null;
}

function normalizeQuestion(input: unknown, index: number): GameQuestion | null {
  if (!input || typeof input !== "object") return null;
  const q = input as Raw;
  const kind = asString(q.kind);
  const prompt = asString(q.prompt);
  if (!kind || !prompt) return null;

  const id = asString(q.id) ?? `q${index + 1}`;
  const explanation = asString(q.explanation);

  switch (kind) {
    case "mcq":
    case "listen": {
      const choices = asStringArray(q.choices);
      const answerIndex = asInt(q.answerIndex);
      if (!choices || choices.length < 2) return null;
      if (answerIndex === null || answerIndex < 0 || answerIndex >= choices.length) return null;
      if (kind === "listen") {
        const ttsText = asString(q.ttsText);
        if (!ttsText) return null;
        return {
          kind: "listen",
          id,
          prompt,
          ttsText,
          transliteration: asString(q.transliteration),
          choices,
          answerIndex,
          ...(explanation ? { explanation } : {}),
        };
      }
      return {
        kind: "mcq",
        id,
        prompt,
        arabic: asString(q.arabic),
        transliteration: asString(q.transliteration),
        choices,
        answerIndex,
        ...(explanation ? { explanation } : {}),
      };
    }

    case "match": {
      if (!Array.isArray(q.pairs)) return null;
      const pairs: { left: string; right: string }[] = [];
      for (const p of q.pairs) {
        if (!p || typeof p !== "object") continue;
        const rec = p as Raw;
        const left = asString(rec.left);
        const right = asString(rec.right);
        if (left && right) pairs.push({ left, right });
      }
      if (pairs.length < 2) return null;
      return { kind: "match", id, prompt, pairs, ...(explanation ? { explanation } : {}) };
    }

    case "type": {
      const accepted = asStringArray(q.accepted);
      if (!accepted || accepted.length === 0) return null;
      return {
        kind: "type",
        id,
        prompt,
        arabic: asString(q.arabic),
        accepted,
        ...(explanation ? { explanation } : {}),
      };
    }

    case "arrange": {
      const tokens = asStringArray(q.tokens);
      if (!tokens || tokens.length < 2) return null;
      if (!Array.isArray(q.correctOrder)) return null;
      const order: number[] = [];
      for (const n of q.correctOrder) {
        const i = asInt(n);
        if (i === null || i < 0 || i >= tokens.length) return null;
        order.push(i);
      }
      // correctOrder must be a permutation covering every token exactly once.
      if (order.length !== tokens.length) return null;
      if (new Set(order).size !== tokens.length) return null;
      return { kind: "arrange", id, prompt, tokens, correctOrder: order, ...(explanation ? { explanation } : {}) };
    }

    case "flashcard": {
      const arabic = asString(q.arabic);
      const english = asString(q.english);
      if (!arabic || !english) return null;
      return {
        kind: "flashcard",
        id,
        prompt,
        arabic,
        transliteration: asString(q.transliteration),
        english,
        ...(explanation ? { explanation } : {}),
      };
    }

    default:
      return null;
  }
}
