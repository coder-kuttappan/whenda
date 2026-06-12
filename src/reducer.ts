import type { ActiveTask, AppState, LogEntry, QueuedTask } from "./types";
import { remainingMs, workedMs, pausedMs } from "./types";

export type Action =
  | { type: "addTasks"; tasks: { title: string; minutes: number | null }[] }
  | { type: "removeTask"; id: string }
  | { type: "updateTask"; id: string; title?: string; plannedMin?: number }
  | { type: "moveTask"; from: number; to: number }
  | { type: "startNext"; now: number }
  | { type: "promote"; id: string; now: number }
  | { type: "pause"; now: number }
  | { type: "resume"; now: number }
  | { type: "reset"; now: number }
  | { type: "adjust"; deltaMin: number; now: number }
  | { type: "finishActive"; outcome: "done" | "skipped"; now: number; startNext: boolean }
  | { type: "discardActive" }
  | { type: "addBlocks"; blocks: { id?: string; title: string; startAt: number; endAt: number }[] }
  | { type: "removeBlock"; id: string }
  | { type: "updateLogTitle"; id: string; title: string }
  | { type: "deleteLogEntry"; id: string }
  | { type: "clearLogBefore"; cutoff: number }
  | { type: "clearLog" }
  | { type: "replaceState"; state: AppState };

export const DEFAULT_MINUTES = 25;

let counter = 0;
function newId(): string {
  return `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function startTask(task: QueuedTask, now: number): ActiveTask {
  return {
    id: task.id,
    title: task.title,
    plannedMin: task.plannedMin,
    status: "running",
    endsAt: now + task.plannedMin * 60_000,
    remainingMs: null,
    workedMsAccum: 0,
    runningSince: now,
    pausedMsAccum: 0,
    pausedSince: null,
    startedAt: now,
  };
}

/** Return the active task to the queue, keeping its remaining time as the new estimate. */
function demote(active: ActiveTask, now: number): QueuedTask {
  const remainMin = Math.max(1, Math.ceil(remainingMs(active, now) / 60_000));
  return { id: active.id, title: active.title, plannedMin: remainMin };
}

function logFrom(active: ActiveTask, outcome: "done" | "skipped", now: number): LogEntry {
  return {
    id: active.id,
    title: active.title,
    plannedMin: active.plannedMin,
    workedMs: workedMs(active, now),
    pausedMs: pausedMs(active, now),
    startedAt: active.startedAt,
    finishedAt: now,
    outcome,
  };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "addTasks": {
      const tasks: QueuedTask[] = action.tasks
        .filter((t) => t.title.trim())
        .map((t) => ({
          id: newId(),
          title: t.title.trim(),
          plannedMin: t.minutes ?? DEFAULT_MINUTES,
        }));
      return tasks.length === 0 ? state : { ...state, queue: [...state.queue, ...tasks] };
    }

    case "removeTask":
      return { ...state, queue: state.queue.filter((t) => t.id !== action.id) };

    case "updateTask":
      return {
        ...state,
        queue: state.queue.map((t) =>
          t.id === action.id
            ? {
                ...t,
                title: action.title?.trim() || t.title,
                plannedMin: action.plannedMin ?? t.plannedMin,
              }
            : t,
        ),
      };

    case "moveTask": {
      const q = [...state.queue];
      if (action.from < 0 || action.from >= q.length) return state;
      const [item] = q.splice(action.from, 1);
      q.splice(Math.max(0, Math.min(action.to, q.length)), 0, item);
      return { ...state, queue: q };
    }

    case "startNext": {
      if (state.active || state.queue.length === 0) return state;
      const [next, ...rest] = state.queue;
      return { ...state, queue: rest, active: startTask(next, action.now) };
    }

    case "promote": {
      const task = state.queue.find((t) => t.id === action.id);
      if (!task) return state;
      const rest = state.queue.filter((t) => t.id !== action.id);
      const queue = state.active ? [demote(state.active, action.now), ...rest] : rest;
      return { ...state, queue, active: startTask(task, action.now) };
    }

    case "pause": {
      const a = state.active;
      if (!a || a.status !== "running") return state;
      return {
        ...state,
        active: {
          ...a,
          status: "paused",
          remainingMs: remainingMs(a, action.now),
          endsAt: null,
          workedMsAccum: workedMs(a, action.now),
          runningSince: null,
          pausedSince: action.now,
        },
      };
    }

    case "resume": {
      const a = state.active;
      if (!a || a.status !== "paused") return state;
      return {
        ...state,
        active: {
          ...a,
          status: "running",
          endsAt: action.now + (a.remainingMs ?? 0),
          remainingMs: null,
          runningSince: action.now,
          pausedMsAccum: pausedMs(a, action.now),
          pausedSince: null,
        },
      };
    }

    case "reset": {
      const a = state.active;
      if (!a) return state;
      return {
        ...state,
        active: {
          ...a,
          status: "paused",
          endsAt: null,
          remainingMs: a.plannedMin * 60_000,
          workedMsAccum: 0,
          runningSince: null,
          pausedMsAccum: 0,
          pausedSince: action.now,
        },
      };
    }

    case "adjust": {
      const a = state.active;
      if (!a) return state;
      const delta = action.deltaMin * 60_000;
      if (a.status === "running") {
        // Never adjust below "ends right now" — minus past zero just ends the task.
        const endsAt = Math.max(action.now, (a.endsAt ?? action.now) + delta);
        return { ...state, active: { ...a, endsAt } };
      }
      const rem = Math.max(0, (a.remainingMs ?? 0) + delta);
      return { ...state, active: { ...a, remainingMs: rem } };
    }

    case "finishActive": {
      const a = state.active;
      if (!a) return state;
      const log = [logFrom(a, action.outcome, action.now), ...state.log];
      if (action.startNext && state.queue.length > 0) {
        const [next, ...rest] = state.queue;
        return { ...state, queue: rest, active: startTask(next, action.now), log };
      }
      return { ...state, active: null, log };
    }

    case "discardActive":
      return state.active ? { ...state, active: null } : state;

    case "addBlocks": {
      const isDuplicate = (b: { title: string; startAt: number; endAt: number }) =>
        state.blocks.some(
          (x) =>
            x.title.toLowerCase() === b.title.trim().toLowerCase() &&
            x.startAt === b.startAt &&
            x.endAt === b.endAt,
        );
      const blocks = action.blocks
        .filter((b) => b.title.trim() && b.endAt > b.startAt && !isDuplicate(b))
        .map((b) => ({
          id: b.id ?? newId(),
          title: b.title.trim(),
          startAt: b.startAt,
          endAt: b.endAt,
        }));
      return blocks.length === 0 ? state : { ...state, blocks: [...state.blocks, ...blocks] };
    }

    case "removeBlock":
      return { ...state, blocks: state.blocks.filter((b) => b.id !== action.id) };

    case "updateLogTitle":
      return {
        ...state,
        log: state.log.map((e) =>
          e.id === action.id && action.title.trim() ? { ...e, title: action.title.trim() } : e,
        ),
      };

    case "deleteLogEntry":
      return { ...state, log: state.log.filter((e) => e.id !== action.id) };

    case "clearLogBefore":
      return { ...state, log: state.log.filter((e) => e.finishedAt >= action.cutoff) };

    case "clearLog":
      return { ...state, log: [] };

    // Another window wrote newer state to localStorage — adopt it wholesale.
    case "replaceState":
      return action.state;
  }
}
