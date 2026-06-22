// Huda AI engine — Anthropic Claude. Thin, generic wrapper used by every
// content generator (placement test, lessons, game questions, hints,
// feedback). Generators build their own system/user prompts and call
// generateObject / generateArray; this module owns the client, the model
// default, and the parse-or-retry loop.

import Anthropic from "@anthropic-ai/sdk";
import type { TextBlock } from "@anthropic-ai/sdk/resources/messages";
import { requireAnthropicKey } from "./env";
import { parseModelArray, parseModelObject } from "./ai-json";

// Haiku is the default: content generation is high-volume and the prompts
// are well-structured, so the cheapest fast model is the right call. Override
// per-deploy with ANTHROPIC_MODEL (e.g. claude-sonnet-4-6 for richer copy).
export const AI_MODEL = process.env.ANTHROPIC_MODEL?.trim() || "claude-haiku-4-5";
const DEFAULT_MAX_TOKENS = 2400;

let cached: Anthropic | null = null;
function client(): Anthropic {
  if (cached) return cached;
  cached = new Anthropic({ apiKey: requireAnthropicKey() });
  return cached;
}

export interface GenerateArgs {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
}

async function rawComplete(args: GenerateArgs): Promise<string> {
  const msg = await client().messages.create({
    model: AI_MODEL,
    max_tokens: args.maxTokens ?? DEFAULT_MAX_TOKENS,
    temperature: args.temperature ?? 0.6,
    system: args.system,
    messages: [{ role: "user", content: args.user }],
  });
  return msg.content
    .filter((b): b is TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
}

const JSON_NUDGE = "\n\nRespond with ONLY valid JSON — no prose, no markdown fences.";

// Generate + parse a JSON object, retrying once with a stronger nudge on a
// parse miss.
export async function generateObject<T = Record<string, unknown>>(
  args: GenerateArgs,
): Promise<T> {
  let lastRaw = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const user = attempt === 0 ? args.user : args.user + JSON_NUDGE;
    lastRaw = await rawComplete({ ...args, user });
    const parsed = parseModelObject(lastRaw);
    if (parsed) return parsed as T;
  }
  throw new Error(
    `Model did not return a parseable JSON object. Last response began: ${lastRaw.slice(0, 120)}`,
  );
}

// Generate + parse a JSON array, retrying once on a parse miss.
export async function generateArray<T = unknown>(args: GenerateArgs): Promise<T[]> {
  let lastRaw = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const user = attempt === 0 ? args.user : args.user + JSON_NUDGE;
    lastRaw = await rawComplete({ ...args, user });
    const parsed = parseModelArray(lastRaw);
    if (parsed) return parsed as T[];
  }
  throw new Error(
    `Model did not return a parseable JSON array. Last response began: ${lastRaw.slice(0, 120)}`,
  );
}

// Plain text completion (hints, encouragement). No JSON contract.
export async function generateText(args: GenerateArgs): Promise<string> {
  return rawComplete(args);
}
