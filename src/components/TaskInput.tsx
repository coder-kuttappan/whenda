import { useState } from "react";
import type { ClipboardEvent, FormEvent } from "react";
import { parseBulk, parseTaskLine } from "../lib/time";

interface TaskInputProps {
  onAdd: (tasks: { title: string; minutes: number | null }[]) => void;
}

export function TaskInput({ onAdd }: TaskInputProps) {
  const [value, setValue] = useState("");
  const [flash, setFlash] = useState<string | null>(null);

  function flashMsg(msg: string) {
    setFlash(msg);
    window.setTimeout(() => setFlash(null), 2500);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = parseTaskLine(value);
    if (!parsed) return;
    onAdd([parsed]);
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
          className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-900/70 px-4 py-3 text-sm text-zinc-100 placeholder-zinc-600 transition-colors focus:border-emerald-500/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!value.trim()}
          className="rounded-xl bg-zinc-100 px-5 text-sm font-semibold text-zinc-900 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
        >
          Add
        </button>
      </div>
      <p className="mt-2 px-1 text-xs text-zinc-600">
        {flash ?? "No time given? Defaults to 25m. Paste a whole list to add many at once."}
      </p>
    </form>
  );
}
