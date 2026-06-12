import type { AppState } from "../types";

const KEY = "whenda.v2";

export function loadState(): AppState {
  const empty: AppState = { queue: [], active: null, log: [] };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as AppState;
    if (!Array.isArray(parsed.queue) || !Array.isArray(parsed.log)) return empty;
    return { queue: parsed.queue, active: parsed.active ?? null, log: parsed.log };
  } catch {
    return empty;
  }
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable — keep running in memory.
  }
}
