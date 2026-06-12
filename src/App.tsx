import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { reducer } from "./reducer";
import { loadState, parseState, saveState, STORAGE_KEY } from "./lib/storage";
import { remainingMs } from "./types";
import { audio } from "./lib/audio";
import { crossedCues } from "./lib/cues";
import { notify, notifyTimeUp, requestNotifyPermission } from "./lib/notify";
import { formatClock, formatMin, formatWallTime } from "./lib/time";
import { applyTheme, initialTheme, onSystemThemeChange, saveToggled, type Theme } from "./lib/theme";
import { openPip, pipSupported, type PipHandles } from "./lib/pip";
import { buildSchedule } from "./lib/schedule";
import { suggestMinutes } from "./lib/suggest";
import { TimerCard } from "./components/TimerCard";
import { TaskInput } from "./components/TaskInput";
import { Queue } from "./components/Queue";
import { Log } from "./components/Log";
import { InstallBanner } from "./components/InstallBanner";
import { MoonIcon, SoundOffIcon, SoundOnIcon, SunIcon } from "./components/icons";

type Tab = "timer" | "log";

/** Footer row showing whether time's-up alerts can actually fire, with a fix. */
function NotifyStatus() {
  const supported = typeof Notification !== "undefined";
  const [perm, setPerm] = useState(supported ? Notification.permission : "denied");
  if (!supported || perm === "granted") return null;
  if (perm === "default") {
    return (
      <p>
        <button
          type="button"
          onClick={async () => setPerm(await Notification.requestPermission())}
          className="text-amber-600 underline decoration-dotted underline-offset-2 hover:text-amber-500 dark:text-amber-400"
        >
          Enable time's-up alerts
        </button>
      </p>
    );
  }
  return (
    <p className="text-amber-600/80 dark:text-amber-400/80">
      Alerts are blocked — allow notifications for this site in your browser, and check System
      Settings → Notifications.
    </p>
  );
}

export default function App() {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const [now, setNow] = useState(() => Date.now());
  const [tab, setTab] = useState<Tab>("timer");
  const [muted, setMuted] = useState(audio.muted);

  const [theme, setTheme] = useState<Theme>(initialTheme);
  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => onSystemThemeChange(setTheme), []);
  function toggleTheme() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    saveToggled(next);
    setTheme(next);
  }

  useEffect(() => saveState(state), [state]);

  // Another window (browser tab vs installed PWA) wrote to storage — adopt
  // its state so deletes and edits can't resurrect across windows.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || e.newValue === null) return;
      const parsed = parseState(e.newValue);
      if (parsed) dispatch({ type: "replaceState", state: parsed });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Tick source: a Web Worker, so ticks keep coming in background tabs. The
  // tick only triggers a re-read of Date.now() — all time math is
  // timestamp-based, so a late tick still shows the correct time.
  const workerRef = useRef<Worker | null>(null);
  useEffect(() => {
    const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = () => setNow(Date.now());
    workerRef.current = worker;
    const onVisible = () => setNow(Date.now());
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      worker.terminate();
      workerRef.current = null;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Tick while anything needs live times — queues and blocks show wall-clock
  // times, and block takeovers must fire on time, even with no task running.
  const needsTicks =
    state.active !== null || state.queue.length > 0 || state.blocks.length > 0;
  useEffect(() => {
    workerRef.current?.postMessage(needsTicks ? "start" : "stop");
  }, [needsTicks]);

  // Audio cues + notification, driven by the remaining time crossing thresholds.
  const prevTickRef = useRef<{ id: string; sec: number } | null>(null);
  useEffect(() => {
    const a = state.active;
    if (!a || a.status !== "running") {
      prevTickRef.current = null;
      return;
    }
    const sec = remainingMs(a, now) / 1000;
    const prev = prevTickRef.current;
    if (prev && prev.id === a.id) {
      for (const cue of crossedCues(prev.sec, sec)) void audio.play(cue);
      if (prev.sec > 0 && sec <= 0) notifyTimeUp(a.title);
    }
    prevTickRef.current = { id: a.id, sec };
  }, [now, state.active]);

  // ----- Live block takeover -----
  // A block whose range covers right now owns the timer card, auto-pauses
  // work, and announces itself. The user can override ("start anyway") or
  // skip the block entirely.
  const overriddenRef = useRef<Set<string>>(new Set());
  const announcedRef = useRef<Set<string>>(new Set());
  const autoPausedRef = useRef<string | null>(null);

  const covering = state.blocks
    .filter((b) => b.startAt <= now && now < b.endAt && !overriddenRef.current.has(b.id))
    .sort((a, b) => a.startAt - b.startAt);
  const liveBlock =
    covering.length > 0
      ? {
          id: covering[0].id,
          title: covering[0].title,
          startAt: covering[0].startAt,
          freeAt: Math.max(...covering.map((b) => b.endAt)),
        }
      : null;

  const prevLiveRef = useRef<string | null>(null);
  useEffect(() => {
    const cur = liveBlock?.id ?? null;
    if (cur && !announcedRef.current.has(cur)) {
      announcedRef.current.add(cur);
      void audio.play("warn");
      notify(liveBlock!.title, `Locked until ${formatWallTime(liveBlock!.freeAt)} — When Da?`, "whenda-block");
      if (state.active?.status === "running") {
        autoPausedRef.current = state.active.id;
        dispatch({ type: "pause", now: Date.now() });
      }
    }
    if (!cur && prevLiveRef.current) {
      void audio.play("chime");
      notify(
        "Block over — When Da?",
        state.active?.status === "paused"
          ? `Resume "${state.active.title}"?`
          : "Back to it?",
        "whenda-block",
      );
    }
    prevLiveRef.current = cur;
  }, [liveBlock?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function skipBlock(id: string) {
    dispatch({ type: "removeBlock", id });
    if (state.active?.status === "paused" && autoPausedRef.current === state.active.id) {
      dispatch({ type: "resume", now: Date.now() });
    }
    autoPausedRef.current = null;
  }

  /**
   * Adding a block whose range covers right now shouldn't ambush you:
   * ask whether to lock in immediately. Declining still adds it (for the
   * schedule and the record) but marks it overridden so it won't take over.
   */
  function addBlocks(blocks: { title: string; startAt: number; endAt: number }[]) {
    const nowMs = Date.now();
    const withIds = blocks.map((b) => ({ ...b, id: crypto.randomUUID() }));
    for (const b of withIds) {
      if (b.startAt <= nowMs && nowMs < b.endAt) {
        const pauseNote = state.active?.status === "running" ? " and pause work" : "";
        const lockIn = window.confirm(
          `"${b.title}" is happening right now, until ${formatWallTime(b.endAt)}. Lock in${pauseNote}?`,
        );
        if (!lockIn) overriddenRef.current.add(b.id);
      }
    }
    dispatch({ type: "addBlocks", blocks: withIds });
  }

  /** Starting work during a live block needs a conscious choice. */
  function confirmDuringBlock(): boolean {
    if (!liveBlock) return true;
    const ok = window.confirm(
      `You're in "${liveBlock.title}" until ${formatWallTime(liveBlock.freeAt)}. Start anyway?`,
    );
    if (ok) for (const b of covering) overriddenRef.current.add(b.id);
    return ok;
  }

  // Tab title countdown — time awareness even when When Da? isn't the front tab.
  useEffect(() => {
    const a = state.active;
    if (liveBlock && (!a || a.status === "paused")) {
      document.title = `🔒 ${formatClock(liveBlock.freeAt - now)} · ${liveBlock.title}`;
      return;
    }
    if (!a) {
      document.title = "When Da?";
      return;
    }
    const rem = remainingMs(a, now);
    const clock = rem < 0 ? `+${formatClock(rem)}` : formatClock(rem);
    document.title = a.status === "paused" ? `⏸ ${clock} · ${a.title}` : `${clock} · ${a.title}`;
  }, [now, state.active, liveBlock]);

  // Schedule: tasks flow around locked blocks; "all done by" includes both.
  const schedule = useMemo(
    () =>
      buildSchedule(
        state.queue,
        state.blocks,
        state.active ? Math.max(0, remainingMs(state.active, now)) : null,
        now,
      ),
    [state.queue, state.blocks, state.active, now],
  );

  // "Behind plan": today's actual-vs-planned drift across finished tasks,
  // plus any overtime on the one running now.
  const d = new Date(now);
  const startOfToday = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  let drift = 0;
  for (const e of state.log) {
    if (e.finishedAt >= startOfToday) drift += e.workedMs - e.plannedMin * 60_000;
  }
  if (state.active) drift += Math.max(0, -remainingMs(state.active, now));

  function start() {
    if (!confirmDuringBlock()) return;
    requestNotifyPermission();
    dispatch({ type: "startNext", now: Date.now() });
  }

  function promote(id: string) {
    if (!confirmDuringBlock()) return;
    requestNotifyPermission();
    dispatch({ type: "promote", id, now: Date.now() });
  }

  function togglePauseResume() {
    const a = state.active;
    if (a) {
      if (a.status === "paused" && !confirmDuringBlock()) return;
      dispatch({ type: a.status === "running" ? "pause" : "resume", now: Date.now() });
    } else if (state.queue.length > 0) start();
  }

  function finish(outcome: "done" | "skipped") {
    if (state.active)
      dispatch({ type: "finishActive", outcome, now: Date.now(), startNext: true });
  }

  // Keyboard shortcuts: space pause/resume/start, d done, s skip.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePauseResume();
      } else if (e.key === "d") {
        finish("done");
      } else if (e.key === "s") {
        finish("skipped");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Floating mini-timer (Document Picture-in-Picture, Chromium only).
  const [pip, setPip] = useState<PipHandles | null>(null);
  const pipActions = useRef({ pause: () => {}, done: () => {} });
  pipActions.current.pause = togglePauseResume;
  pipActions.current.done = () => finish("done");

  async function togglePip() {
    if (pip) {
      pip.win.close();
      setPip(null);
      return;
    }
    try {
      const handles = await openPip({
        onPause: () => pipActions.current.pause(),
        onDone: () => pipActions.current.done(),
        onClosed: () => setPip(null),
      });
      setPip(handles);
    } catch {
      // User denied or the browser refused — nothing to do.
    }
  }

  useEffect(() => {
    if (!pip) return;
    const a = state.active;
    if (!a || pip.win.closed) {
      pip.win.close();
      setPip(null);
      return;
    }
    const rem = remainingMs(a, now);
    const over = rem < 0;
    pip.titleEl.textContent = a.title;
    pip.timeEl.textContent = `${over ? "+" : ""}${formatClock(rem)}`;
    pip.timeEl.style.color =
      a.status === "paused"
        ? "#a1a1aa"
        : over || rem <= 60_000
          ? "#f87171"
          : rem <= 300_000
            ? "#fbbf24"
            : "#fafafa";
    pip.pauseBtn.innerHTML = a.status === "paused" ? "&#9654;" : "&#10074;&#10074;";
  }, [pip, now, state.active]);

  return (
    <div className="min-h-screen text-zinc-900 dark:text-zinc-100">
      <div className="mx-auto max-w-xl px-4 pb-16 pt-8 sm:pt-12">
        <header className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
              When Da<span className="text-emerald-500 dark:text-emerald-400">?</span>
            </h1>
            <p className="mt-0.5 text-xs text-zinc-500">when will I be done?</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-full p-2 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </button>
            <button
              type="button"
              onClick={() => setMuted(audio.toggleMute())}
              className="rounded-full p-2 text-zinc-500 transition-colors hover:bg-zinc-200 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              title={muted ? "Unmute sounds" : "Mute sounds"}
              aria-label={muted ? "Unmute sounds" : "Mute sounds"}
            >
              {muted ? <SoundOffIcon /> : <SoundOnIcon />}
            </button>
            <nav className="flex rounded-full border border-zinc-200 bg-white p-1 text-sm font-medium dark:border-zinc-800 dark:bg-zinc-900/60">
              {(["timer", "log"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-full px-4 py-1.5 capitalize transition-colors ${
                    tab === t
                      ? "bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900"
                      : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  {t}
                </button>
              ))}
            </nav>
          </div>
        </header>

        <InstallBanner />

        {tab === "timer" ? (
          <>
            <TimerCard
              active={state.active}
              nextUp={state.queue[0] ?? null}
              now={now}
              liveBlock={liveBlock}
              onSkipBlock={skipBlock}
              projectedDoneAt={schedule.activeDoneAt}
              projectedSplit={schedule.activeSplit}
              onStart={start}
              onPause={() => dispatch({ type: "pause", now: Date.now() })}
              onResume={() => {
                if (confirmDuringBlock()) dispatch({ type: "resume", now: Date.now() });
              }}
              onReset={() => dispatch({ type: "reset", now: Date.now() })}
              onAdjust={(deltaMin) => dispatch({ type: "adjust", deltaMin, now: Date.now() })}
              onDone={() =>
                dispatch({ type: "finishActive", outcome: "done", now: Date.now(), startNext: true })
              }
              onSkip={() =>
                dispatch({ type: "finishActive", outcome: "skipped", now: Date.now(), startNext: true })
              }
              onDiscard={() => {
                if (window.confirm("Delete this task? It won't appear in the log."))
                  dispatch({ type: "discardActive" });
              }}
              onPopOut={pipSupported && state.active ? togglePip : undefined}
            />
            {Math.abs(drift) >= 5 * 60_000 && (
              <p
                className={`mt-3 text-center text-xs font-medium ${
                  drift > 0
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {drift > 0
                  ? `~${formatMin(Math.round(drift / 60_000))} behind your estimates today`
                  : `~${formatMin(Math.round(-drift / 60_000))} ahead of your estimates today`}
              </p>
            )}
            <TaskInput
              onAdd={(tasks) => dispatch({ type: "addTasks", tasks })}
              onAddBlocks={addBlocks}
              suggest={(title) => suggestMinutes(title, state.log)}
            />
            <Queue
              items={schedule.items}
              liveBlockId={liveBlock?.id ?? null}
              taskCount={state.queue.length}
              finishAt={schedule.finishAt}
              onPromote={promote}
              onRemove={(id) => dispatch({ type: "removeTask", id })}
              onRemoveBlock={(id) => dispatch({ type: "removeBlock", id })}
              onUpdate={(id, patch) => dispatch({ type: "updateTask", id, ...patch })}
              onMove={(from, to) => dispatch({ type: "moveTask", from, to })}
            />
          </>
        ) : (
          <Log
            log={state.log}
            now={now}
            onRename={(id, title) => dispatch({ type: "updateLogTitle", id, title })}
            onDelete={(id) => dispatch({ type: "deleteLogEntry", id })}
            onClearBefore={(cutoff) => dispatch({ type: "clearLogBefore", cutoff })}
            onClear={() => dispatch({ type: "clearLog" })}
          />
        )}

        <footer className="mt-12 space-y-1 text-center text-xs text-zinc-400 dark:text-zinc-500">
          <NotifyStatus />
          <p className="hidden sm:block">
            <kbd>space</kbd> pause/resume · <kbd>d</kbd> done · <kbd>s</kbd> skip
          </p>
          <p>Everything stays in your browser — no account, no server.</p>
        </footer>
      </div>
    </div>
  );
}
