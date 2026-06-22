// Pure, testable streak + date math for gamification. No I/O, no Supabase.
// All date handling is UTC and string-based (YYYY-MM-DD) so it's deterministic
// and matches the `last_active_date` column shape (date, stored as YYYY-MM-DD).

// Today's date in UTC as a YYYY-MM-DD string.
export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10);
}

// Parse a YYYY-MM-DD string to a UTC-midnight epoch (ms). Returns NaN for
// malformed input so callers can treat it as "no valid previous date".
function utcEpoch(dateStr: string): number {
  // `${dateStr}T00:00:00.000Z` forces UTC interpretation regardless of locale.
  const ms = Date.parse(`${dateStr}T00:00:00.000Z`);
  return ms;
}

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// True when `today` is exactly the calendar day after `prev` (UTC).
export function isYesterday(prev: string, today: string): boolean {
  const prevMs = utcEpoch(prev);
  const todayMs = utcEpoch(today);
  if (Number.isNaN(prevMs) || Number.isNaN(todayMs)) return false;
  return todayMs - prevMs === ONE_DAY_MS;
}

// Compute the new streak value given the last active date, the current day,
// and the streak so far:
//   - same day        => unchanged (but at least 1, so a first action counts)
//   - consecutive day  => currentStreak + 1
//   - any other case   => reset to 1
//     (first ever activity, a gap of 2+ days, or a malformed/future date)
export function computeStreak(
  lastActiveDate: string | null,
  today: string,
  currentStreak: number,
): number {
  if (!lastActiveDate) return 1;

  const prevMs = utcEpoch(lastActiveDate);
  const todayMs = utcEpoch(today);
  if (Number.isNaN(prevMs) || Number.isNaN(todayMs)) return 1;

  // Same calendar day: keep the streak, but never report below 1.
  if (prevMs === todayMs) return Math.max(currentStreak, 1);

  // Exactly one day later: extend the streak.
  if (isYesterday(lastActiveDate, today)) {
    return Math.max(currentStreak, 0) + 1;
  }

  // Gap (or out-of-order date): streak resets to today's single day.
  return 1;
}
