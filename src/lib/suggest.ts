import type { LogEntry } from "../types";

/**
 * Estimate memory: if this exact task title was completed before, suggest
 * the median of the last few actual times. Pure log lookup — no AI.
 */
export function suggestMinutes(
  title: string,
  log: LogEntry[],
): { minutes: number; count: number } | null {
  const key = title.trim().toLowerCase();
  if (key.length < 3) return null;
  const matches = log
    .filter((e) => e.outcome === "done" && e.title.trim().toLowerCase() === key)
    .slice(0, 3);
  if (matches.length < 2) return null;
  const mins = matches
    .map((e) => Math.max(1, Math.round(e.workedMs / 60_000)))
    .sort((a, b) => a - b);
  return { minutes: mins[Math.floor(mins.length / 2)], count: matches.length };
}
