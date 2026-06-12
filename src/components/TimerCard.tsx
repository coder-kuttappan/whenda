import type { ActiveTask, QueuedTask } from "../types";
import { remainingMs } from "../types";
import { formatClock, formatWallTime, formatMin } from "../lib/time";
import { Ring } from "./Ring";
import { PlayIcon, PauseIcon, CheckIcon, SkipIcon, XIcon, PipIcon } from "./icons";

interface TimerCardProps {
  active: ActiveTask | null;
  nextUp: QueuedTask | null;
  now: number;
  /** Wall-clock finish projection for the active task, flowing around locked blocks. */
  projectedDoneAt: number | null;
  projectedSplit: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onReset: () => void;
  onAdjust: (deltaMin: number) => void;
  onDone: () => void;
  onSkip: () => void;
  onDiscard: () => void;
  /** Pop out the floating mini-timer. Undefined where the browser can't do it. */
  onPopOut?: () => void;
}

function Pill({
  onClick,
  children,
  title,
  accent = false,
}: {
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
  accent?: boolean;
}) {
  const colors = accent
    ? "bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-400"
    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 dark:bg-zinc-800/80 dark:text-zinc-300 dark:hover:bg-zinc-700 dark:hover:text-zinc-100";
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-400 ${colors}`}
    >
      {children}
    </button>
  );
}

const CARD =
  "rounded-3xl border border-zinc-200 bg-white shadow-xl shadow-zinc-900/5 dark:border-zinc-800/80 dark:bg-zinc-900/50 dark:shadow-black/30";

export function TimerCard(props: TimerCardProps) {
  const { active, nextUp, now } = props;

  if (!active) {
    return (
      <section className={`${CARD} px-6 py-10 text-center`}>
        {nextUp ? (
          <>
            <p className="text-sm text-zinc-500">Up next</p>
            <h2 className="mt-1 text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              {nextUp.title}
            </h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {formatMin(nextUp.plannedMin)}
            </p>
            <button
              type="button"
              onClick={props.onStart}
              className="mx-auto mt-6 inline-flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/25 transition hover:scale-105 hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              aria-label="Start"
            >
              <PlayIcon className="ml-1 h-7 w-7" />
            </button>
            <p className="mt-3 text-xs text-zinc-500">Start</p>
          </>
        ) : (
          <>
            <h2 className="text-xl font-semibold text-zinc-800 dark:text-zinc-200">
              Nothing queued
            </h2>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-zinc-500">
              Add what you need to do below, with a time for each — Whenda counts you down through
              your day and tells you when you'll be done.
            </p>
          </>
        )}
      </section>
    );
  }

  const rem = remainingMs(active, now);
  const overtime = rem < 0;
  const paused = active.status === "paused";
  const remSec = rem / 1000;
  const fraction = overtime ? 1 : rem / (active.plannedMin * 60_000);

  const colorClass = overtime
    ? "text-red-500"
    : remSec <= 60
      ? "text-red-500 dark:text-red-400"
      : remSec <= 300
        ? "text-amber-500 dark:text-amber-400"
        : "text-emerald-500 dark:text-emerald-400";

  const doneBy = !paused && !overtime && props.projectedDoneAt !== null;

  return (
    <section className={`${CARD} relative px-6 pb-7 pt-6`}>
      {props.onPopOut && (
        <button
          type="button"
          onClick={props.onPopOut}
          className="absolute left-3.5 top-3.5 rounded-md p-1.5 text-zinc-300 transition-colors hover:bg-zinc-100 hover:text-zinc-600 dark:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-zinc-300"
          title="Pop out a floating mini-timer (stays on top of every window)"
          aria-label="Pop out floating mini-timer"
        >
          <PipIcon />
        </button>
      )}
      <button
        type="button"
        onClick={props.onDiscard}
        className="absolute right-3.5 top-3.5 rounded-md p-1.5 text-zinc-300 transition-colors hover:bg-zinc-100 hover:text-red-500 dark:text-zinc-600 dark:hover:bg-zinc-800 dark:hover:text-red-400"
        title="Delete this task — removed without logging"
        aria-label="Delete this task"
      >
        <XIcon />
      </button>
      <h2
        className="truncate px-8 text-center text-lg font-semibold text-zinc-900 dark:text-zinc-100"
        title={active.title}
      >
        {active.title}
      </h2>
      <p className="mt-0.5 text-center text-xs text-zinc-500">
        {paused
          ? "paused — break time isn't counted as work"
          : overtime
            ? `planned ${formatMin(active.plannedMin)} — you're over`
            : doneBy
              ? `done by ${formatWallTime(props.projectedDoneAt!)}${
                  props.projectedSplit ? " — around your locked blocks" : ""
                }`
              : `planned ${formatMin(active.plannedMin)}`}
      </p>

      <div className="mt-4">
        <Ring
          fraction={fraction}
          colorClass={paused ? "text-zinc-300 dark:text-zinc-600" : colorClass}
          pulse={overtime && !paused}
        >
          <span
            className={`tnums text-6xl font-bold tracking-tight ${
              overtime
                ? "text-red-500 dark:text-red-400"
                : paused
                  ? "text-zinc-500 dark:text-zinc-400"
                  : "text-zinc-900 dark:text-zinc-50"
            }`}
          >
            {overtime ? `+${formatClock(rem)}` : formatClock(rem)}
          </span>
          <span className="mt-1 text-xs font-medium uppercase tracking-widest text-zinc-400 dark:text-zinc-500">
            {paused ? "paused" : overtime ? "overtime" : "remaining"}
          </span>
        </Ring>
      </div>

      {overtime ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={props.onDone}
            className="inline-flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg shadow-emerald-500/25 transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            <CheckIcon /> Done
          </button>
          <Pill onClick={() => props.onAdjust(5)} title="Keep going for 5 more minutes">
            +5 min
          </Pill>
          <Pill onClick={() => props.onAdjust(15)} title="Keep going for 15 more minutes">
            +15 min
          </Pill>
          <Pill onClick={props.onSkip} title="Move on without completing">
            <SkipIcon /> Skip
          </Pill>
        </div>
      ) : (
        <>
          <div className="mt-5 flex items-center justify-center gap-5">
            <Pill onClick={() => props.onAdjust(-5)} title="Take 5 minutes off">
              −5
            </Pill>
            <button
              type="button"
              onClick={paused ? props.onResume : props.onPause}
              className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/25 transition hover:scale-105 hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
              aria-label={paused ? "Resume" : "Pause"}
            >
              {paused ? <PlayIcon className="ml-1 h-7 w-7" /> : <PauseIcon className="h-7 w-7" />}
            </button>
            <Pill onClick={() => props.onAdjust(5)} title="Add 5 minutes">
              +5
            </Pill>
          </div>
          <div className="mt-4 flex items-center justify-center gap-2">
            <Pill onClick={props.onReset} title="Back to the full planned time">
              Reset
            </Pill>
            <Pill onClick={props.onSkip} title="Move on without completing">
              <SkipIcon /> Skip
            </Pill>
            <Pill accent onClick={props.onDone} title="Mark done and move to the next task">
              <CheckIcon /> Done
            </Pill>
          </div>
        </>
      )}
    </section>
  );
}
