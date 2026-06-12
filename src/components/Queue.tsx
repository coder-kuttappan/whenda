import { useState } from "react";
import type { QueuedTask } from "../types";
import type { ScheduleItem } from "../lib/schedule";
import { formatMin, formatWallTime, parseDuration } from "../lib/time";
import { GripIcon, LockIcon, PlayIcon, XIcon } from "./icons";

interface QueueProps {
  items: ScheduleItem[];
  /** The block currently taking over the timer card, if any — marked "now" here. */
  liveBlockId: string | null;
  taskCount: number;
  finishAt: number | null;
  onPromote: (id: string) => void;
  onRemove: (id: string) => void;
  onRemoveBlock: (id: string) => void;
  onUpdate: (id: string, patch: { title?: string; plannedMin?: number }) => void;
  onMove: (from: number, to: number) => void;
}

function EditableTitle({ task, onUpdate }: { task: QueuedTask; onUpdate: QueueProps["onUpdate"] }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(task.title);
          setEditing(true);
        }}
        className="block w-full truncate text-left text-sm text-zinc-700 hover:text-zinc-950 dark:text-zinc-200 dark:hover:text-white"
        title="Click to edit"
      >
        {task.title}
      </button>
    );
  }
  const commit = () => {
    if (draft.trim()) onUpdate(task.id, { title: draft.trim() });
    setEditing(false);
  };
  return (
    <input
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setEditing(false);
      }}
      className="w-full rounded-md border border-emerald-500/50 bg-white px-2 py-0.5 text-sm text-zinc-900 focus:outline-none dark:bg-zinc-950 dark:text-zinc-100"
    />
  );
}

function EditableDuration({
  task,
  onUpdate,
}: {
  task: QueuedTask;
  onUpdate: QueueProps["onUpdate"];
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(String(task.plannedMin));
          setEditing(true);
        }}
        className="shrink-0 rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-500 hover:bg-zinc-200 hover:text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700 dark:hover:text-zinc-200"
        title="Click to change the estimate"
      >
        {formatMin(task.plannedMin)}
      </button>
    );
  }
  const commit = () => {
    const min = parseDuration(draft);
    if (min) onUpdate(task.id, { plannedMin: min });
    setEditing(false);
  };
  return (
    <input
      autoFocus
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
        if (e.key === "Escape") setEditing(false);
      }}
      placeholder="45m"
      className="tnums w-16 shrink-0 rounded-full border border-emerald-500/50 bg-white px-2 py-0.5 text-center text-xs text-zinc-900 focus:outline-none dark:bg-zinc-950 dark:text-zinc-100"
    />
  );
}

export function Queue(props: QueueProps) {
  const { items, taskCount, finishAt } = props;
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  if (items.length === 0) return null;

  return (
    <section className="mt-8">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
          Up next{" "}
          {taskCount > 0 && <span className="text-zinc-400 dark:text-zinc-600">· {taskCount}</span>}
        </h3>
        {finishAt !== null && (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            All done by{" "}
            <span className="tnums font-semibold text-emerald-600 dark:text-emerald-400">
              {formatWallTime(finishAt)}
            </span>
          </p>
        )}
      </div>

      <ul className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800/80 dark:bg-zinc-900/40">
        {items.map((item) => {
          if (item.kind === "block") {
            const b = item.block;
            return (
              <li
                key={b.id}
                className="group flex items-center gap-2 border-b border-zinc-100 bg-amber-500/5 px-3 py-2.5 last:border-b-0 dark:border-zinc-800/60 dark:bg-amber-500/10"
              >
                <span className="px-0.5 text-amber-500" title="Locked — tasks flow around this">
                  <LockIcon />
                </span>
                <div className="min-w-0 flex-1 truncate text-sm text-zinc-700 dark:text-zinc-300">
                  {b.title}
                </div>
                {b.id === props.liveBlockId && (
                  <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                    now
                  </span>
                )}
                <span className="tnums shrink-0 text-xs font-medium text-amber-600 dark:text-amber-400">
                  {formatWallTime(b.startAt)} – {formatWallTime(b.endAt)}
                </span>
                <button
                  type="button"
                  onClick={() => props.onRemoveBlock(b.id)}
                  className="shrink-0 rounded-md p-1.5 text-zinc-400 opacity-0 transition-opacity hover:bg-zinc-100 hover:text-red-500 group-hover:opacity-100 group-focus-within:opacity-100 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-red-400"
                  title="Remove this block"
                >
                  <XIcon />
                </button>
              </li>
            );
          }

          const { task, queueIndex: qi, doneAt, split } = item;
          return (
            <li
              key={task.id}
              draggable
              onDragStart={() => setDragIndex(qi)}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIndex(qi);
              }}
              onDragLeave={() => setOverIndex((cur) => (cur === qi ? null : cur))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex !== null && dragIndex !== qi) props.onMove(dragIndex, qi);
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              className={`group flex items-center gap-2 border-b border-zinc-100 px-3 py-2.5 last:border-b-0 dark:border-zinc-800/60 ${
                dragIndex === qi ? "opacity-40" : ""
              } ${overIndex === qi && dragIndex !== qi ? "border-t-2 border-t-emerald-400" : ""}`}
            >
              <span
                className="cursor-grab text-zinc-300 group-hover:text-zinc-400 dark:text-zinc-600 dark:group-hover:text-zinc-400"
                title="Drag to reorder"
              >
                <GripIcon />
              </span>
              <div className="min-w-0 flex-1">
                <EditableTitle task={task} onUpdate={props.onUpdate} />
              </div>
              {split && (
                <span
                  className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400"
                  title="A locked block interrupts this task — the finish time accounts for it"
                >
                  split
                </span>
              )}
              <EditableDuration task={task} onUpdate={props.onUpdate} />
              <span
                className={`tnums hidden w-20 shrink-0 text-right text-xs sm:block ${
                  split ? "text-amber-600 dark:text-amber-400" : "text-zinc-500 dark:text-zinc-400"
                }`}
                title={
                  split
                    ? "Finishes after your locked block"
                    : "When this task will be done"
                }
              >
                → {formatWallTime(doneAt)}
              </span>
              <span className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                <button
                  type="button"
                  onClick={() => props.onPromote(task.id)}
                  className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-emerald-600 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-emerald-400"
                  title="Start this now"
                >
                  <PlayIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => props.onRemove(task.id)}
                  className="rounded-md p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-red-500 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-red-400"
                  title="Remove"
                >
                  <XIcon />
                </button>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
