import { useState } from "react";
import type { LogEntry } from "../types";
import { dayLabel, formatMin, formatSpent, formatWallTime } from "../lib/time";
import { CheckIcon, CopyIcon, SkipIcon } from "./icons";

interface LogProps {
  log: LogEntry[];
  now: number;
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

function toMarkdown(groups: { label: string; entries: LogEntry[] }[]): string {
  const lines: string[] = ["# Whenda log", ""];
  for (const g of groups) {
    lines.push(`## ${g.label}`, "");
    for (const e of g.entries) {
      if (e.outcome === "done") {
        lines.push(
          `- ${e.title} — planned ${formatMin(e.plannedMin)}, took ${formatSpent(e.workedMs)}`,
        );
      } else {
        lines.push(`- ${e.title} — skipped after ${formatSpent(e.workedMs)}`);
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
    <span className="text-xs text-zinc-500">
      planned {formatMin(entry.plannedMin)} · took{" "}
      <span
        className={
          over
            ? "font-medium text-amber-600 dark:text-amber-400"
            : under
              ? "font-medium text-emerald-600 dark:text-emerald-400"
              : "text-zinc-600 dark:text-zinc-400"
        }
      >
        {formatSpent(entry.workedMs)}
      </span>
      {entry.pausedMs >= 60_000 && (
        <span className="text-zinc-400 dark:text-zinc-600"> · {formatSpent(entry.pausedMs)} paused</span>
      )}
    </span>
  );
}

export function Log({ log, now, onClear }: LogProps) {
  const [copied, setCopied] = useState(false);
  const groups = groupByDay(log, now);

  if (log.length === 0) {
    return (
      <section className="rounded-3xl border border-zinc-200 bg-white px-6 py-12 text-center shadow-xl shadow-zinc-900/5 dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:shadow-black/30">
        <h2 className="text-lg font-semibold text-zinc-700 dark:text-zinc-300">Nothing logged yet</h2>
        <p className="mx-auto mt-2 max-w-xs text-sm text-zinc-500">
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

  return (
    <section>
      <div className="mb-3 flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">Done</h2>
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
            className="rounded-full px-3 py-1.5 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-red-500 dark:hover:bg-zinc-800 dark:hover:text-red-400"
          >
            Clear
          </button>
        </div>
      </div>

      {groups.map((g) => {
        const totalWorked = g.entries.reduce((s, e) => s + e.workedMs, 0);
        return (
          <div key={g.label} className="mb-5">
            <div className="mb-1.5 flex items-baseline justify-between px-1">
              <h3 className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{g.label}</h3>
              <span className="tnums text-xs text-zinc-500">{formatSpent(totalWorked)} worked</span>
            </div>
            <ul className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800/80 dark:bg-zinc-900/40">
              {g.entries.map((e) => (
                <li
                  key={e.id}
                  className="flex items-center gap-3 border-b border-zinc-100 px-4 py-2.5 last:border-b-0 dark:border-zinc-800/60"
                >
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
                    <p
                      className={`truncate text-sm ${
                        e.outcome === "done" ? "text-zinc-800 dark:text-zinc-200" : "text-zinc-500"
                      }`}
                    >
                      {e.title}
                    </p>
                    <PlannedVsActual entry={e} />
                  </div>
                  <span className="tnums shrink-0 text-xs text-zinc-400 dark:text-zinc-600">
                    {formatWallTime(e.finishedAt)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
