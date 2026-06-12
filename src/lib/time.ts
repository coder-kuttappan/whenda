/** Parse a standalone duration string: "45", "45m", "1.5h", "1h30m", "90 min". Minutes, or null. */
export function parseDuration(input: string): number | null {
  const text = input.trim().toLowerCase();
  if (!text) return null;

  // "1h30m" / "1h 30m" / "1 hour 30 minutes"
  const hm = text.match(/^(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?\s*(?:(\d+)\s*m(?:ins?|inutes?)?)?$/);
  if (hm) {
    const min = Math.round(parseFloat(hm[1]) * 60) + (hm[2] ? parseInt(hm[2], 10) : 0);
    return min > 0 ? min : null;
  }
  const m = text.match(/^(\d+(?:\.\d+)?)\s*m(?:ins?|inutes?)?$/);
  if (m) {
    const min = Math.round(parseFloat(m[1]));
    return min > 0 ? min : null;
  }
  const bare = text.match(/^(\d+(?:\.\d+)?)$/);
  if (bare) {
    const min = Math.round(parseFloat(bare[1]));
    return min > 0 ? min : null;
  }
  return null;
}

/**
 * Parse one task line: title with an optional trailing duration.
 * "Write report 45m" → { title: "Write report", minutes: 45 }
 * "Deep work 1.5h", "Call bank (10m)", "Review 1h30m" all work.
 * A bare trailing number is NOT treated as a duration ("Email 3 clients" stays intact).
 */
export function parseTaskLine(line: string): { title: string; minutes: number | null } | null {
  // Strip list markers: "- ", "* ", "1. ", "- [ ] ", "- [x] "
  let text = line
    .replace(/^\s*(?:[-*+]\s+)?(?:\[[ xX]\]\s+)?/, "")
    .replace(/^\s*\d+[.)]\s+/, "")
    .trim();
  if (!text) return null;

  const tail = text.match(
    /[\s,–—-]*[([]?\s*(\d+(?:\.\d+)?\s*h(?:ours?|rs?)?(?:\s*\d+\s*m(?:ins?|inutes?)?)?|\d+(?:\.\d+)?\s*m(?:ins?|inutes?)?)\s*[)\]]?\s*$/i,
  );
  if (tail && tail.index !== undefined && tail.index > 0) {
    const minutes = parseDuration(tail[1]);
    const title = text.slice(0, tail.index).trim();
    if (minutes && title) return { title, minutes };
  }
  return { title: text, minutes: null };
}

/** Parse pasted text into multiple tasks (one per non-empty line). */
export function parseBulk(text: string): { title: string; minutes: number | null }[] {
  return text
    .split(/\r?\n/)
    .map(parseTaskLine)
    .filter((t): t is { title: string; minutes: number | null } => t !== null);
}

/** "12:34" or "1:02:34" from ms (absolute value). */
export function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.round(Math.abs(ms) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** "45m" / "1h 30m" / "2h" from minutes. */
export function formatMin(min: number): string {
  if (min < 60) return `${min}m`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** "45m" / "1h 02m" / "32s" from ms — for actual-time-spent in the log. */
export function formatSpent(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  return formatMin(Math.round(totalSec / 60));
}

/** "3:45 PM" from epoch ms. */
export function formatWallTime(epoch: number): string {
  return new Date(epoch).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

/** Day bucket label for the log: "Today", "Yesterday", or "Mon, 9 Jun". */
export function dayLabel(epoch: number, now: number): string {
  const d = new Date(epoch);
  const t = new Date(now);
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((startOf(t) - startOf(d)) / 86_400_000);
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
}
