import { useEffect, useState } from "react";
import { XIcon } from "./icons";

const DISMISS_KEY = "whenda.installDismissed";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Shown on phones when the app isn't installed yet. Chromium gets a real
 * install button (beforeinstallprompt); iOS gets Add-to-Home-Screen
 * instructions since Apple provides no install API.
 */
export function InstallBanner() {
  const [show, setShow] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (localStorage.getItem(DISMISS_KEY)) return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) return;

    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua);
    if (!ios && !/android/i.test(ua)) return; // phones only

    if (ios) {
      setIsIos(true);
      setShow(true);
      return;
    }
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setShow(true);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (!show) return null;

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setShow(false);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    dismiss();
  }

  return (
    <div className="relative mb-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 pr-10 dark:bg-emerald-500/10">
      <button
        type="button"
        onClick={dismiss}
        className="absolute right-2.5 top-2.5 rounded-md p-1 text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
        aria-label="Dismiss"
      >
        <XIcon />
      </button>
      <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
        Install When Da? on your phone
      </p>
      <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
        {isIos
          ? "Tap the Share button, then “Add to Home Screen” — it runs full-screen like an app."
          : "Get it on your home screen — it runs full-screen like an app."}{" "}
        Heads-up: while the app is in the background on a phone, beeps and alerts can't fire. The
        timer itself always stays correct.
      </p>
      {!isIos && (
        <button
          type="button"
          onClick={install}
          className="mt-2 rounded-full bg-emerald-500 px-4 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400"
        >
          Install
        </button>
      )}
    </div>
  );
}
