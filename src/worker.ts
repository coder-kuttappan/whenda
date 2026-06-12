/**
 * Tick source for the timer. Lives in a Web Worker because browsers throttle
 * main-thread timers in background tabs; worker timers keep firing. The tick
 * carries no time data — the app recomputes remaining time from timestamps,
 * so even if the OS pauses the worker, the next tick self-corrects.
 */
let interval: ReturnType<typeof setInterval> | null = null;

self.onmessage = (e: MessageEvent<"start" | "stop">) => {
  if (e.data === "start" && interval === null) {
    interval = setInterval(() => self.postMessage("tick"), 500);
  } else if (e.data === "stop" && interval !== null) {
    clearInterval(interval);
    interval = null;
  }
};
