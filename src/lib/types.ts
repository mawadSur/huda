// ============================================================================
// Huda shared domain types. The single source of truth for every feature
// module. Agents building auth, placement, lessons/games, and progress all
// import from here. Keep DB row shapes in sync with supabase/migrations.
// ============================================================================

// ---- Arabic variety the learner is studying ----
export type Variety = "msa" | "egyptian" | "levantine" | "gulf";

export const VARIETIES: { id: Variety; label: string; blurb: string }[] = [
  { id: "msa", label: "Modern Standard Arabic", blurb: "The written standard — news, books, formal speech across the Arab world." },
  { id: "egyptian", label: "Egyptian Arabic", blurb: "The most widely understood dialect — film, TV, and music." },
  { id: "levantine", label: "Levantine Arabic", blurb: "Spoken in Syria, Lebanon, Jordan, and Palestine." },
  { id: "gulf", label: "Gulf Arabic", blurb: "Spoken across Saudi Arabia, UAE, Kuwait, Qatar, and the Gulf." },
];

// ---- The three skills the curriculum covers ----
export type Skill = "alphabet" | "vocab" | "grammar";

export const SKILLS: { id: Skill; label: string; emoji: string }[] = [
  { id: "alphabet", label: "Alphabet & Reading", emoji: "🔤" },
  { id: "vocab", label: "Vocabulary", emoji: "💬" },
  { id: "grammar", label: "Grammar", emoji: "🧩" },
];

// ---- Proficiency levels (CEFR-style, trimmed for v1) ----
export type Level = "A0" | "A1" | "A2" | "B1";

export const LEVELS: Level[] = ["A0", "A1", "A2", "B1"];

export const LEVEL_LABELS: Record<Level, string> = {
  A0: "Absolute Beginner",
  A1: "Beginner",
  A2: "Elementary",
  B1: "Intermediate",
};

// ============================================================================
// Database row shapes (mirror supabase/migrations/0001_init.sql)
// ============================================================================

export interface Profile {
  id: string; // = auth.users.id
  display_name: string | null;
  variety: Variety;
  level: Level; // current working level (set by placement, advances over time)
  xp: number;
  streak: number; // consecutive-day streak
  last_active_date: string | null; // YYYY-MM-DD (UTC)
  onboarded: boolean; // picked a variety + name
  placement_done: boolean;
  created_at: string;
}

export interface PlacementScore {
  alphabet: number; // 0–100
  vocab: number; // 0–100
  grammar: number; // 0–100
  total: number; // 0–100
}

export interface PlacementResultRow {
  id: string;
  user_id: string;
  level: Level;
  score: PlacementScore;
  taken_at: string;
}

export type LessonStatus = "not_started" | "in_progress" | "completed";

export interface LessonProgressRow {
  id: string;
  user_id: string;
  lesson_id: string; // references a Lesson.id from the curriculum
  status: LessonStatus;
  best_score: number; // 0–100
  stars: number; // 0–3
  completed_at: string | null;
  updated_at: string;
}

// ============================================================================
// Curriculum (static skeleton — see src/lib/curriculum.ts).
// Lesson *content* (questions) is AI-generated per variety at runtime.
// ============================================================================

export interface Lesson {
  id: string; // stable slug, e.g. "alphabet-1"
  unit: number; // which unit it belongs to
  skill: Skill;
  level: Level;
  order: number; // order within the curriculum
  title: string; // English title
  subtitle: string; // one-line description
  emoji: string;
  xpReward: number; // XP for first completion
}

export interface Unit {
  id: number;
  title: string;
  subtitle: string;
  emoji: string;
  skill: Skill;
}

// ============================================================================
// AI-generated content contracts.
// Generators return these shapes; the game engine renders them; the cache
// (content_cache table) stores them keyed by `${variety}:${lessonId}`.
// ============================================================================

// A single game question. `kind` discriminates the render mode. Every kind
// carries a `prompt` (English instruction) plus kind-specific fields.
export type GameQuestion =
  | McqQuestion
  | MatchQuestion
  | TypeQuestion
  | ArrangeQuestion
  | ListenQuestion
  | FlashcardQuestion;

export type GameQuestionKind = GameQuestion["kind"];

interface BaseQuestion {
  id: string;
  prompt: string; // English instruction shown to the learner
  explanation?: string; // shown after answering
}

// Multiple choice — pick the correct option.
export interface McqQuestion extends BaseQuestion {
  kind: "mcq";
  arabic?: string; // Arabic stimulus shown above the choices
  transliteration?: string;
  choices: string[];
  answerIndex: number;
}

// Match Arabic ↔ English pairs.
export interface MatchQuestion extends BaseQuestion {
  kind: "match";
  pairs: { left: string; right: string }[]; // left = Arabic, right = English
}

// Type the answer (transliteration or English meaning).
export interface TypeQuestion extends BaseQuestion {
  kind: "type";
  arabic?: string;
  accepted: string[]; // accepted answers, compared case/space-insensitively
}

// Arrange tokens into the correct order (build a word or sentence).
export interface ArrangeQuestion extends BaseQuestion {
  kind: "arrange";
  tokens: string[]; // shuffled tokens shown to the learner
  correctOrder: number[]; // indices into `tokens` giving the correct sequence
}

// Listening — hear Arabic (browser TTS) then pick the meaning.
export interface ListenQuestion extends BaseQuestion {
  kind: "listen";
  ttsText: string; // Arabic text spoken via SpeechSynthesis (lang ar)
  transliteration?: string;
  choices: string[];
  answerIndex: number;
}

// Flashcard — study a card (no scoring; advances on "Got it").
export interface FlashcardQuestion extends BaseQuestion {
  kind: "flashcard";
  arabic: string;
  transliteration?: string;
  english: string;
}

// Full content payload for one lesson.
export interface LessonContent {
  lessonId: string;
  variety: Variety;
  title: string;
  intro: string; // 1–2 sentence English intro shown before the game
  questions: GameQuestion[];
}

// ---- Placement test ----
export interface PlacementQuestion {
  id: string;
  skill: Skill;
  level: Level; // difficulty tier this question probes
  prompt: string;
  arabic?: string;
  transliteration?: string;
  choices: string[];
  answerIndex: number;
}

export interface PlacementTest {
  questions: PlacementQuestion[];
}

// What the client POSTs back when submitting the placement test.
export interface PlacementSubmission {
  answers: { questionId: string; skill: Skill; level: Level; correct: boolean }[];
}

// ============================================================================
// Gamification constants
// ============================================================================

export const XP_PER_CORRECT = 10;
export const XP_LESSON_COMPLETE_BONUS = 20;

// Stars awarded by accuracy on a completed lesson.
export function starsForScore(score: number): number {
  if (score >= 90) return 3;
  if (score >= 70) return 2;
  if (score >= 1) return 1;
  return 0;
}
