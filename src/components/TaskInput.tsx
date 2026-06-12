import { useState } from "react";
import type { ClipboardEvent, FormEvent } from "react";
import { formatMin, parseBulk, parseTaskLine } from "../lib/time";

interface TaskInputProps {
  onAdd: (tasks: { title: string; minutes: number | null }[]) => void;
  /** Estimate memory: typical actual minutes for a previously-done title. */
  suggest: (title: string) => { minutes: number; count: number } | null;
}

export function TaskInput({ onAdd, suggest }: TaskInputProps) {
  const [value, setValue] = useState("");
  const [flash, setFlash] = useState<string | null>(null);

  const parsed = value.trim() ? parseTaskLine(value) : null;
  const suggestion = parsed && parsed.minutes === null ? suggest(parsed.title) : null;

  function flashMsg(msg: string) {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 2500);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!parsed) return;
    // No explicit time → past actuals for this exact title beat the 25m default.
    onAdd([{ title: parsed.title, minutes: parsed.minutes ?? suggestion?.minutes ?? null }]);
    setValue("");
  }

  function handlePaste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text");
    if (!text.includes("\n")) return;
    e.preventDefault();
    const tasks = parseBulk(text);
    if (tasks.length > 0) {
      onAdd(tasks);
      setValue("");
      flashMsg(`Added ${tasks.length} task${tasks.length === 1 ? "" : "s"} from your list`);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6">
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onPaste={handlePaste}
          placeholder='Add a task…  e.g. "Write report 45m"'
          aria-label="Add a task"
          className="min-w-0 flex-1 rounded-xl border border-zinc-300 bg-white px-4 py-3 text-sm text-zinc-900 placeholder-zinc-400 transition-colors focus:border-emerald-500/60 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-100 dark:placeholder-zinc-600"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          className="rounded-xl bg-zinc-900 px-5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-30 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          Add
        </button>
      </div>
      <p className="mt-2 px-1 text-xs text-zinc-400 dark:text-zinc-600">
        {flash ??
          (suggestion ? (
            <span className="text-emerald-600 dark:text-emerald-400">
              You've done this before — last {suggestion.count} times took ~
              {formatMin(suggestion.minutes)}. Adding with that.
            </span>
          ) : (
            "No time given? Defaults to 25m. Paste a whole list to add many at once."
          ))}
      </p>
    </form>
  );
}
