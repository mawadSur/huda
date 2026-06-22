// Minimal structured logger. Emits one-line JSON so Vercel log search works.
// Use instead of bare console.log so events are filterable.

type Level = "info" | "warn" | "error";

function emit(level: Level, event: string, detail?: Record<string, unknown>) {
  const line = JSON.stringify({ level, event, ...detail });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const log = {
  info: (event: string, detail?: Record<string, unknown>) => emit("info", event, detail),
  warn: (event: string, detail?: Record<string, unknown>) => emit("warn", event, detail),
  error: (event: string, detail?: Record<string, unknown>) => emit("error", event, detail),
};
