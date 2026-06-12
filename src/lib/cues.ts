import type { CueSound } from "./audio";

/**
 * Escalating audio cue points, in seconds remaining:
 *   10 min — one soft note
 *   5 min — two notes
 *   ≤2 min — every 30s
 *   ≤1 min — every 15s
 *   ≤30s — every 5s
 *   0 — completion chime
 *   overtime — nudge every full minute over
 */
const CUE_POINTS: { sec: number; sound: CueSound }[] = [
  { sec: 600, sound: "soft" },
  { sec: 300, sound: "warn" },
  { sec: 120, sound: "warn" },
  { sec: 90, sound: "warn" },
  { sec: 60, sound: "urgent" },
  { sec: 45, sound: "urgent" },
  { sec: 30, sound: "urgent" },
  { sec: 25, sound: "urgent" },
  { sec: 20, sound: "urgent" },
  { sec: 15, sound: "urgent" },
  { sec: 10, sound: "urgent" },
  { sec: 5, sound: "urgent" },
  { sec: 0, sound: "chime" },
];

/**
 * Cues crossed while remaining time fell from `prevSec` to `nowSec`.
 * Stateless: adding time (+5) simply moves `prevSec` up, so cues re-fire
 * naturally on the way back down. Returns at most one cue per tick (the
 * most urgent crossed) so a long OS sleep doesn't fire a beep barrage.
 */
export function crossedCues(prevSec: number, nowSec: number): CueSound[] {
  if (nowSec >= prevSec) return [];
  const crossed = CUE_POINTS.filter((c) => nowSec <= c.sec && c.sec < prevSec);
  const out: CueSound[] = crossed.length > 0 ? [crossed[crossed.length - 1].sound] : [];

  // Overtime escalates: a nudge each minute for the first 5 over,
  // then a rising alarm every 30 seconds.
  if (nowSec < 0) {
    const step = nowSec >= -300 ? 60 : 30;
    if (Math.floor(nowSec / step) < Math.floor(Math.min(prevSec, 0) / step)) {
      out.push(nowSec >= -300 ? "nudge" : "alarm");
    }
  }
  return out;
}
