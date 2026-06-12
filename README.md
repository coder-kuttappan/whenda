# When Da?

*"When, da?"* — Malayalam-English for the question this app exists to answer.

A task timer for people who struggle with time awareness. List what you need to do, estimate how long each thing takes, and Whenda counts you down through your day — task by task. It answers: **"When will I be done with all of this?"**

This is the v2 rebuild. The original MVP's timer used `setInterval` in React state, which browsers throttle in background tabs — the timer silently paused whenever you switched away. v2 is architected so that bug is impossible.

## How the timer works

- **Timestamp-based**: the app stores *when the task ends* (`endsAt`), and every tick recomputes `remaining = endsAt − now`. Backgrounding, OS sleep, even closing the tab — on the next tick or page load the time is correct.
- **Web Worker ticks**: the tick source runs in a worker thread, which browsers don't throttle the way they throttle main-thread timers, so the display and audio cues stay live in background tabs.
- **localStorage**: tasks, the running timer, and the log survive refresh. No account, no server.

## Features

- Natural-language input: "Write report 45m", "Deep work 1.5h", "Review 1h30m" (no time → 25m default)
- Bulk paste a markdown/numbered list to add many tasks at once
- Per-task and whole-queue "done by HH:MM" times
- Escalating audio cues (10m, 5m, then more insistent under 2m) + completion chime + browser notification
- Overtime mode: counts up in red with Done / +5 / +15 / Skip
- Pause = break (tracked separately, not counted as work time)
- Log with planned vs actual per task, grouped by day, copy as markdown
- Live countdown in the tab title

## Develop

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build to dist/
```

Stack: React 19 + TypeScript + Vite + Tailwind CSS 4. No other runtime dependencies.
