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

const TIME_TOKEN = String.raw`(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?`;
const RANGE_RE = new RegExp(String.raw`^(.*\S)[\s,]+${TIME_TOKEN}\s*[-–—]\s*${TIME_TOKEN}$`, "i");

/**
 * Parse a fixed commitment: title + time range for today.
 * "School pickup 3:30pm-4:15pm", "Standup 9:30-9:45am", "Call 15:30-16:15".
 * Without am/pm the times are read as 24-hour. Returns minutes since midnight.
 */
export function parseTimeRange(
  line: string,
): { title: string; startMin: number; endMin: number } | null {
  const m = line
    .replace(/^\s*(?:[-*+]\s+)?(?:\[[ xX]\]\s+)?/, "")
    .replace(/^\s*\d+[.)]\s+/, "")
    .trim()
    .match(RANGE_RE);
  if (!m) return null;
  const [, title, h1s, m1s, mer1raw, h2s, m2s, mer2raw] = m;
  const h1 = parseInt(h1s, 10);
  const h2 = parseInt(h2s, 10);
  const min1 = m1s ? parseInt(m1s, 10) : 0;
  const min2 = m2s ? parseInt(m2s, 10) : 0;
  let mer1 = mer1raw?.toLowerCase() as "am" | "pm" | undefined;
  const mer2 = mer2raw?.toLowerCase() as "am" | "pm" | undefined;
  if (h1 > 23 || h2 > 23 || min1 > 59 || min2 > 59) return null;
  if ((mer1 && h1 > 12) || (mer2 && h2 > 12)) return null;

  const toMin = (h: number, mm: number, mer?: "am" | "pm") => {
    if (mer === "pm" && h !== 12) h += 12;
    if (mer === "am" && h === 12) h = 0;
    return h * 60 + mm;
  };
  if (!mer1 && mer2) {
    // "11:30-1:30pm" — start shares the meridiem unless that inverts the range.
    mer1 = mer2;
    if (toMin(h1, min1, mer1) >= toMin(h2, min2, mer2)) mer1 = mer2 === "pm" ? "am" : "pm";
  }
  const startMin = toMin(h1, min1, mer1);
  const endMin = toMin(h2, min2, mer2);
  if (endMin <= startMin) return null;
  return { title: title.trim(), startMin, endMin };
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
