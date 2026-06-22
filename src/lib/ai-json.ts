// Shared JSON extractor for Claude responses. Every AI generator in Huda
// asks the model to "respond with ONLY a JSON value"; this strips markdown
// fences, then either parses the whole string or extracts the first balanced
// { ... } / [ ... ] blob. Returns null on anything unparseable — the caller
// decides whether to retry or surface an error.

function stripFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
}

export function parseModelObject(raw: string): Record<string, unknown> | null {
  const cleaned = stripFences(raw);
  try {
    const parsed: unknown = JSON.parse(cleaned);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fall through to the extracted-blob attempt.
  }
  const match = cleaned.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const parsed: unknown = JSON.parse(match[0]);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

export function parseModelArray(raw: string): unknown[] | null {
  const cleaned = stripFences(raw);
  try {
    const parsed: unknown = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Fall through to the extracted-blob attempt.
  }
  const match = cleaned.match(/\[[\s\S]*\]/);
  if (!match) return null;
  try {
    const parsed: unknown = JSON.parse(match[0]);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    return null;
  }
  return null;
}
