import { useRef, useState } from "react";
import type { ClipboardEvent, FormEvent } from "react";
import { formatMin, formatWallTime, parseBulk, parseTaskLine, parseTimeRange } from "../lib/time";
import { LockIcon } from "./icons";

interface TaskInputProps {
  onAdd: (tasks: { title: string; minutes: number | null }[]) => void;
  onAddBlocks: (blocks: { title: string; startAt: number; endAt: number }[]) => void;
  /** Estimate memory: typical actual minutes for a previously-done title. */
  suggest: (title: string) => { minutes: number; count: number } | null;
}

function todayAt(minutesSinceMidnight: number): number {
  const d = new Date();
  return (
    new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() +
    minutesSinceMidnight * 60_000
  );
}

export function TaskInput({ onAdd, onAddBlocks, suggest }: TaskInputProps) {
  const [value, setValue] = useState("");
  const [flash, setFlash] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function insertBlockTemplate() {
    setValue((v) => (v.trim() ? `${v.trim()} 3:30-4:15pm` : "School pickup 3:30-4:15pm"));
    inputRef.current?.focus();
  }

  const range = value.trim() ? parseTimeRange(value) : null;
  const parsed = !range && value.trim() ? parseTaskLine(value) : null;
  const suggestion = parsed && parsed.minutes === null ? suggest(parsed.title) : null;

  function flashMsg(msg: string) {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 3500);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (range) {
      const startAt = todayAt(range.startMin);
      const endAt = todayAt(range.endMin);
      if (endAt <= Date.now()) {
        flashMsg("That time has already passed today — block not added.");
        return;
      }
      onAddBlocks([{ title: range.title, startAt, endAt }]);
      setValue("");
      flashMsg(
        `🔒 Locked ${formatWallTime(startAt)}–${formatWallTime(endAt)}: ${range.title}`,
      );
      return;
    }
    if (!parsed) return;
    // No explicit time → past actuals for this exact title beat the 25m default.
    onAdd([{ title: parsed.title, minutes: parsed.minutes ?? suggestion?.minutes ?? null }]);
    setValue("");
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text");
    if (!text.includes("\n")) return;
    e.preventDefault();
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    const blocks: { title: string; startAt: number; endAt: number }[] = [];
    const taskLines: string[] = [];
    for (const line of lines) {
      const r = parseTimeRange(line);
      if (r) {
        const endAt = todayAt(r.endMin);
        if (endAt > Date.now())
          blocks.push({ title: r.title, startAt: todayAt(r.startMin), endAt });
      } else {
        taskLines.push(line);
      }
    }
    const tasks = parseBulk(taskLines.join("\n"));
    if (tasks.length > 0) onAdd(tasks);
    if (blocks.length > 0) onAddBlocks(blocks);
    if (tasks.length + blocks.length > 0) {
      setValue("");
      const parts = [];
      if (tasks.length > 0) parts.push(`${tasks.length} task${tasks.length === 1 ? "" : "s"}`);
      if (blocks.length > 0)
        parts.push(`${blocks.length} locked block${blocks.length === 1 ? "" : "s"}`);
      flashMsg(`Added ${parts.join(" and ")} from your list`);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6">
      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPaste={handlePaste}
          placeholder='Add a task…  e.g. "Write report 45m"'
          aria-label="Add a task or locked block"
          className="min-w-0 flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-emerald-500/60 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-100 dark:placeholder-zinc-600"
        />
        <button
          type="button"
          onClick={insertBlockTemplate}
          title="Lock a fixed commitment (meeting, pickup…) — fills in the format for you"
          aria-label="Add a locked block"
          className="rounded-xl border border-zinc-300 px-3 text-amber-600 transition-colors hover:border-amber-400 hover:bg-amber-500/10 dark:border-zinc-800 dark:text-amber-400 dark:hover:border-amber-500/50"
        >
          <LockIcon />
        </button>
        <button
          type="submit"
          disabled={!value.trim()}
          className="rounded-xl bg-zinc-900 px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-30 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          Add
        </button>
      </div>
      <p className="mt-2 px-1 text-xs text-zinc-400 dark:text-zinc-500">
        {flash ??
          (range ? (
            <span className="text-amber-600 dark:text-amber-400">
              🔒 Locked block today, {formatWallTime(todayAt(range.startMin))}–
              {formatWallTime(todayAt(range.endMin))} — tasks will flow around it.
            </span>
          ) : suggestion ? (
            <span className="text-emerald-600 dark:text-emerald-400">
              You've done this before — last {suggestion.count} times took ~
              {formatMin(suggestion.minutes)}. Adding with that.
            </span>
          ) : (
            "No time? Defaults to 25m. Paste a list for many. The 🔒 locks a fixed commitment."
          ))}
      </p>
    </form>
  );
}
