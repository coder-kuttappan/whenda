import type { AppState } from "../types";

export const STORAGE_KEY = "whenda.v2";

/** Parse a raw localStorage value into app state, or null if invalid. */
export function parseState(raw: string): AppState | null {
  try {
    const parsed = JSON.parse(raw) as AppState;
    if (!Array.isArray(parsed.queue) || !Array.isArray(parsed.log)) return null;
    return {
      queue: parsed.queue,
      active: parsed.active ?? null,
      blocks: parsed.blocks ?? [],
      log: parsed.log,
    };
  } catch {
    return null;
  }
}

export function loadState(): AppState {
  const empty: AppState = { queue: [], active: null, blocks: [], log: [] };
  const raw = localStorage.getItem(STORAGE_KEY);
  const parsed = raw ? parseState(raw) : null;
  if (!parsed) return empty;
  // Blocks are today-only: drop ones that are already over.
  return { ...parsed, blocks: parsed.blocks.filter((b) => b.endAt > Date.now()) };
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable — keep running in memory.
  }
}
