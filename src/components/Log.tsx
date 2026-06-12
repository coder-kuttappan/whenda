import { Fragment, useState } from "react";
import type { LogEntry } from "../types";
import { dayLabel, formatMin, formatSpent, formatWallTime } from "../lib/time";
import { CheckIcon, ChevronIcon, CopyIcon, SkipIcon, XIcon } from "./icons";

/** Idle gaps between tasks shorter than this don't count as breaks. */
const BREAK_THRESHOLD_MS = 5 * 60_000;

interface LogProps {
  log: LogEntry[];
  now: number;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onClearBefore: (cutoff: number) => void;
  onClear: () => void;
}

function groupByDay(log: LogEntry[], now: number): { label: string; entries: LogEntry[] }[] {
  const groups: { label: string; entries: LogEntry[] }[] = [];
  for (const entry of log) {
    const label = dayLabel(entry.finishedAt, now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.entries.push(entry);
    else groups.push({ label, entries: [entry] });
  }
  return groups;
}

/** Idle time between this (newer) entry's start and the next-older entry's finish. */
function gapBefore(entry: LogEntry, older: LogEntry | undefined): number {
  if (!older || entry.startedAt === undefined) return 0;
  return entry.startedAt - older.finishedAt;
}

function toMarkdown(groups: { label: string; entries: LogEntry[] }[]): string {
  const lines: string[] = ["# When Da? — log", ""];
  for (const g of groups) {
    lines.push(`## ${g.label}`, "");
    // Oldest first reads naturally in markdown.
    const chrono = [...g.entries].reverse();
    for (let i = 0; i < chrono.length; i++) {
      const e = chrono[i];
      if (e.outcome === "done") {
        lines.push(
          `- ${e.title} — planned ${formatMin(e.plannedMin)}, took ${formatSpent(e.workedMs)}`,
        );
      } else {
        lines.push(`- ${e.title} — skipped after ${formatSpent(e.workedMs)}`);
      }
      const newer = chrono[i + 1];
      if (newer) {
        const gap = gapBefore(newer, e);
        if (gap >= BREAK_THRESHOLD_MS) lines.push(`- *break — ${formatSpent(gap)}*`);
      }
    }
    lines.push("");
  }
  return lines.join("\n").trim() + "\n";
}

function PlannedVsActual({ entry }: { entry: LogEntry }) {
  if (entry.outcome === "skipped") {
    return (
      <span className="text-xs text-zinc-500">skipped after {formatSpent(entry.workedMs)}</span>
    );
  }
  const plannedMs = entry.plannedMin * 60_000;
  const over = entry.workedMs > plannedMs * 1.05;
  const under = entry.workedMs < plannedMs * 0.95;
  return (
    <span className="text-xs text-zinc-500 dark:text-zinc-400">
      planned {formatMin(entry.plannedMin)} · took{" "}
      <span
        className={
          over
            ? "font-medium text-amber-600 dark:text-amber-400"
            : under
              ? "font-medium text-emerald-600 dark:text-emerald-400"
              : "text-zinc-600 dark:text-zinc-300"
        }
      >
        {formatSpent(entry.workedMs)}
      </span>
      {entry.pausedMs >= 60_000 && (
        <span className="text-zinc-400 dark:text-zinc-500">
          {" "}
          · {formatSpent(entry.pausedMs)} paused
        </span>
      )}
    </span>
  );
}

function EntryTitle({ entry, onRename }: { entry: LogEntry; onRename: LogProps["onRename"] }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(entry.title);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(entry.title);
          setEditing(true);
        }}
        title="Click to edit"
        className={`block w-full truncate text-left text-sm ${
          entry.outcome === "done"
            ? "text-zinc-800 hover:text-zinc-950 dark:text-zinc-200 dark:hover:text-white"
            : "text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300"
        }`}
      >
        {entry.title}
      </button>
    );
  }
  const commit = () => {
    if (draft.trim()) onRename(entry.id, draft.trim());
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

function DayEntries({
  entries,
  onRename,
  onDelete,
}: {
  entries: LogEntry[];
  onRename: LogProps["onRename"];
  onDelete: LogProps["onDelete"];
}) {
  return (
    <ul className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800/80 dark:bg-zinc-900/40">
      {entries.map((e, i) => {
        const gap = gapBefore(e, entries[i + 1]);
        return (
          <Fragment key={e.id}>
            <li className="group flex items-center gap-3 border-b border-zinc-100 px-4 py-2.5 last:border-b-0 dark:border-zinc-800/60">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
                  e.outcome === "done"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500"
                }`}
              >
                {e.outcome === "done" ? (
                  <CheckIcon className="h-3.5 w-3.5" />
                ) : (
                  <SkipIcon className="h-3 w-3" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <EntryTitle entry={e} onRename={onRename} />
                <PlannedVsActual entry={e} />
              </div>
              <span className="tnums shrink-0 text-xs text-zinc-400 dark:text-zinc-500">
                {formatWallTime(e.finishedAt)}
              </span>
              <button
                type="button"
                onClick={() => onDelete(e.id)}
                className="shrink-0 rounded-md p-1.5 text-zinc-400 opacity-0 transition-opacity hover:bg-zinc-100 hover:text-red-500 group-hover:opacity-100 group-focus-within:opacity-100 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-red-400"
                title="Delete this entry"
              >
                <XIcon />
              </button>
            </li>
            {gap >= BREAK_THRESHOLD_MS && (
              <li className="border-b border-zinc-100 bg-zinc-50/80 px-4 py-1.5 text-center text-xs text-zinc-400 last:border-b-0 dark:border-zinc-800/60 dark:bg-zinc-900/70 dark:text-zinc-500">
                ☕ {formatSpent(gap)} break
              </li>
            )}
          </Fragment>
        );
      })}
    </ul>
  );
}

export function Log({ log, now, onRename, onDelete, onClearBefore, onClear }: LogProps) {
  const [copied, setCopied] = useState(false);
  const [openDays, setOpenDays] = useState<Set<string>>(new Set());
  const groups = groupByDay(log, now);
  const todayGroup = groups.find((g) => g.label === "Today");
  const olderGroups = groups.filter((g) => g.label !== "Today");

  if (log.length === 0) {
    return (
      <section className="rounded-3xl border border-zinc-200 bg-white px-6 py-12 text-center shadow-xl shadow-zinc-900/5 dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:shadow-black/30">
        <h2 className="text-lg font-semibold text-zinc-700 dark:text-zinc-300">
          Nothing logged yet
        </h2>
        <p className="mx-auto mt-2 max-w-xs text-sm text-zinc-500 dark:text-zinc-400">
          Finished and skipped tasks land here, with planned vs actual time — so you learn how long
          things really take.
        </p>
      </section>
    );
  }

  async function copyMarkdown() {
    try {
      await navigator.clipboard.writeText(toMarkdown(groups));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — nothing sensible to do.
    }
  }

  function toggleDay(label: string) {
    setOpenDays((cur) => {
      const next = new Set(cur);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  function clearOlder() {
    const d = new Date(now);
    const cutoff = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    if (window.confirm("Clear all log entries from before today? This can't be undone."))
      onClearBefore(cutoff);
  }

  return (
    <section>
      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Today
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800/80 dark:text-zinc-300 dark:hover:bg-zinc-700"
          >
            <CopyIcon /> {copied ? "Copied!" : "Copy as markdown"}
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Clear the whole log? This can't be undone.")) onClear();
            }}
            className="rounded-full px-3 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-red-500 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-red-400"
          >
            Clear all
          </button>
        </div>
      </div>

      {todayGroup ? (
        <div className="mb-6">
          <div className="mb-1.5 flex justify-end px-1">
            <span className="tnums text-xs text-zinc-500 dark:text-zinc-400">
              {formatSpent(todayGroup.entries.reduce((s, e) => s + e.workedMs, 0))} worked
            </span>
          </div>
          <DayEntries entries={todayGroup.entries} onRename={onRename} onDelete={onDelete} />
        </div>
      ) : (
        <p className="mb-6 px-1 text-sm text-zinc-500 dark:text-zinc-400">
          Nothing finished yet today.
        </p>
      )}

      {olderGroups.length > 0 && (
        <>
          <div className="mb-2 flex items-baseline justify-between px-1">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Earlier
            </h2>
            <button
              type="button"
              onClick={clearOlder}
              className="text-xs font-medium text-zinc-500 underline decoration-dotted underline-offset-2 hover:text-red-500 dark:text-zinc-400 dark:hover:text-red-400"
            >
              Clear days before today
            </button>
          </div>
          <ul className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800/80 dark:bg-zinc-900/40">
            {olderGroups.map((g) => {
              const open = openDays.has(g.label);
              const total = g.entries.reduce((s, e) => s + e.workedMs, 0);
              const doneCount = g.entries.filter((e) => e.outcome === "done").length;
              return (
                <li key={g.label} className="border-b border-zinc-100 last:border-b-0 dark:border-zinc-800/60">
                  <button
                    type="button"
                    onClick={() => toggleDay(g.label)}
                    className="flex w-full items-center gap-2 px-4 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                  >
                    <ChevronIcon
                      className={`h-3.5 w-3.5 shrink-0 text-zinc-400 transition-transform dark:text-zinc-500 ${open ? "rotate-90" : ""}`}
                    />
                    <span className="flex-1 text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      {g.label}
                    </span>
                    <span className="tnums text-xs text-zinc-500 dark:text-zinc-400">
                      {doneCount} done · {formatSpent(total)} worked
                    </span>
                  </button>
                  {open && (
                    <div className="px-3 pb-3">
                      <DayEntries entries={g.entries} onRename={onRename} onDelete={onDelete} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
