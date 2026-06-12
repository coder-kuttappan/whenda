import type { FixedBlock, QueuedTask } from "../types";

export interface TaskSlot {
  kind: "task";
  task: QueuedTask;
  queueIndex: number;
  doneAt: number;
  /** True when a locked block interrupts this task mid-way. */
  split: boolean;
}
export interface BlockSlot {
  kind: "block";
  block: FixedBlock;
}
export type ScheduleItem = TaskSlot | BlockSlot;

export interface Schedule {
  /** Tasks and blocks in the order they resolve, finish times ascending. */
  items: ScheduleItem[];
  /** When everything — tasks and commitments — is over. */
  finishAt: number | null;
  /** Projected wall-clock finish of the active task, flowing around blocks. */
  activeDoneAt: number | null;
  activeSplit: boolean;
}

function upcoming(blocks: FixedBlock[], now: number): FixedBlock[] {
  return blocks.filter((b) => b.endAt > now).sort((a, b) => a.startAt - b.startAt);
}

/** Overlapping or touching blocks act as one blocked window. */
function mergedWindows(blocks: FixedBlock[]): { startAt: number; endAt: number }[] {
  const out: { startAt: number; endAt: number }[] = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (last && b.startAt <= last.endAt) last.endAt = Math.max(last.endAt, b.endAt);
    else out.push({ startAt: b.startAt, endAt: b.endAt });
  }
  return out;
}

/** Advance from `cursor` through `needMs` of work, skipping blocked windows. */
function flowWork(
  cursor: number,
  needMs: number,
  windows: { startAt: number; endAt: number }[],
): { doneAt: number; split: boolean } {
  let split = false;
  let started = false;
  let i = 0;
  for (;;) {
    while (i < windows.length && windows[i].endAt <= cursor) i++;
    const w = windows[i];
    if (!w) return { doneAt: cursor + needMs, split };
    if (w.startAt <= cursor) {
      // Sitting inside a block: it delays the start (no split unless work began).
      if (started) split = true;
      cursor = w.endAt;
      continue;
    }
    const room = w.startAt - cursor;
    if (needMs <= room) return { doneAt: cursor + needMs, split };
    needMs -= room;
    started = true;
    split = true;
    cursor = w.endAt;
    i++;
  }
}

export function buildSchedule(
  queue: QueuedTask[],
  blocks: FixedBlock[],
  activeRemainingMs: number | null,
  now: number,
): Schedule {
  const ups = upcoming(blocks, now);
  const windows = mergedWindows(ups);

  let cursor = now;
  let activeDoneAt: number | null = null;
  let activeSplit = false;
  if (activeRemainingMs !== null) {
    const r = flowWork(now, Math.max(0, activeRemainingMs), windows);
    activeDoneAt = r.doneAt;
    activeSplit = r.split;
    cursor = r.doneAt;
  }

  const items: ScheduleItem[] = [];
  let bi = 0;
  for (let qi = 0; qi < queue.length; qi++) {
    const r = flowWork(cursor, queue[qi].plannedMin * 60_000, windows);
    // Blocks that resolve before this task does come first — finish times stay ascending.
    while (bi < ups.length && ups[bi].endAt <= r.doneAt) {
      items.push({ kind: "block", block: ups[bi++] });
    }
    items.push({ kind: "task", task: queue[qi], queueIndex: qi, doneAt: r.doneAt, split: r.split });
    cursor = r.doneAt;
  }
  while (bi < ups.length) items.push({ kind: "block", block: ups[bi++] });

  const times = items.map((it) => (it.kind === "task" ? it.doneAt : it.block.endAt));
  if (activeDoneAt !== null) times.push(activeDoneAt);

  return {
    items,
    finishAt: times.length > 0 ? Math.max(...times) : null,
    activeDoneAt,
    activeSplit,
  };
}
