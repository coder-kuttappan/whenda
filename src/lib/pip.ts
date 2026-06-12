/**
 * Floating mini-timer via the Document Picture-in-Picture API — a small
 * always-on-top window with the countdown. Chromium-only (Chrome, Edge,
 * Arc, Brave); the button is hidden where unsupported.
 */
interface DocumentPip {
  requestWindow(options: { width: number; height: number }): Promise<Window>;
}

function dpip(): DocumentPip | undefined {
  return (window as unknown as { documentPictureInPicture?: DocumentPip })
    .documentPictureInPicture;
}

export const pipSupported = typeof window !== "undefined" && dpip() !== undefined;

export interface PipHandles {
  win: Window;
  titleEl: HTMLElement;
  timeEl: HTMLElement;
  pauseBtn: HTMLButtonElement;
}

export async function openPip(actions: {
  onPause: () => void;
  onDone: () => void;
  onClosed: () => void;
}): Promise<PipHandles> {
  const win = await dpip()!.requestWindow({ width: 290, height: 116 });
  const doc = win.document;
  doc.title = "When Da?";

  const style = doc.createElement("style");
  style.textContent = `
    * { margin: 0; box-sizing: border-box; }
    body {
      background: #0a0c11; color: #fafafa; height: 100vh; overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      display: flex; flex-direction: column; justify-content: center; gap: 4px;
      padding: 10px 16px; user-select: none;
    }
    .title { font-size: 12px; color: #a1a1aa; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .time { font-size: 42px; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -1px; line-height: 1.1; }
    .btns { display: flex; gap: 6px; }
    button {
      border: 0; border-radius: 999px; width: 34px; height: 34px; font-size: 14px;
      cursor: pointer; background: #27272a; color: #e4e4e7; display: flex; align-items: center; justify-content: center;
    }
    button:hover { background: #3f3f46; }
    .done { background: #10b981; color: #06281d; font-weight: 700; }
    .done:hover { background: #34d399; }
  `;
  doc.head.appendChild(style);

  doc.body.innerHTML = `
    <div class="title"></div>
    <div class="row">
      <div class="time">--:--</div>
      <div class="btns">
        <button class="pause" title="Pause / resume">&#10074;&#10074;</button>
        <button class="done" title="Done — next task">&#10003;</button>
      </div>
    </div>`;

  const pauseBtn = doc.querySelector(".pause") as HTMLButtonElement;
  (doc.querySelector(".done") as HTMLButtonElement).addEventListener("click", actions.onDone);
  pauseBtn.addEventListener("click", actions.onPause);
  win.addEventListener("pagehide", actions.onClosed);

  return {
    win,
    titleEl: doc.querySelector(".title") as HTMLElement,
    timeEl: doc.querySelector(".time") as HTMLElement,
    pauseBtn,
  };
}
