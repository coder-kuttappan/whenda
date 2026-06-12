export interface QueuedTask {
  id: string;
  title: string;
  plannedMin: number;
}

export type ActiveStatus = "running" | "paused";

export interface ActiveTask {
  id: string;
  title: string;
  plannedMin: number;
  status: ActiveStatus;
  /** Epoch ms when the timer hits zero. Set while running; null while paused. */
  endsAt: number | null;
  /** Remaining ms snapshot while paused (negative = paused during overtime). Null while running. */
  remainingMs: number | null;
  /** Work time accumulated across previous running stretches. */
  workedMsAccum: number;
  /** Epoch ms when the current running stretch began. Null while paused. */
  runningSince: number | null;
  /** Break time accumulated across previous pauses. */
  pausedMsAccum: number;
  /** Epoch ms when the current pause began. Null while running. */
  pausedSince: number | null;
  /** Epoch ms when this task was first started. */
  startedAt: number;
}

export interface LogEntry {
  id: string;
  title: string;
  plannedMin: number;
  workedMs: number;
  pausedMs: number;
  /** When the task was started — used to surface idle gaps between tasks as breaks. Missing on entries logged before this field existed. */
  startedAt?: number;
  finishedAt: number;
  outcome: "done" | "skipped";
}

/** A fixed commitment today (meeting, pickup) that tasks must flow around. */
export interface FixedBlock {
  id: string;
  title: string;
  startAt: number;
  endAt: number;
}

export interface AppState {
  queue: QueuedTask[];
  active: ActiveTask | null;
  blocks: FixedBlock[];
  log: LogEntry[];
}

/** Remaining ms for the active task at a given moment (negative = overtime). */
export function remainingMs(task: ActiveTask, now: number): number {
  return task.status === "running" ? (task.endsAt ?? now) - now : (task.remainingMs ?? 0);
}

/** Total work time so far, including the current running stretch. */
export function workedMs(task: ActiveTask, now: number): number {
  return task.workedMsAccum + (task.runningSince !== null ? now - task.runningSince : 0);
}

/** Total break time so far, including the current pause. */
export function pausedMs(task: ActiveTask, now: number): number {
  return task.pausedMsAccum + (task.pausedSince !== null ? now - task.pausedSince : 0);
}
