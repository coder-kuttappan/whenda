import type { ReactNode } from "react";

interface RingProps {
  /** 0..1 portion of planned time remaining. */
  fraction: number;
  /** Tailwind text-* class — the ring strokes with currentColor. */
  colorClass: string;
  pulse?: boolean;
  children: ReactNode;
}

const R = 130;
const CIRCUMFERENCE = 2 * Math.PI * R;

export function Ring({ fraction, colorClass, pulse = false, children }: RingProps) {
  const clamped = Math.max(0, Math.min(1, fraction));
  return (
    <div className={`relative mx-auto aspect-square w-full max-w-72 ${colorClass}`}>
      <svg viewBox="0 0 300 300" className="h-full w-full -rotate-90">
        <circle
          cx="150"
          cy="150"
          r={R}
          fill="none"
          strokeWidth="10"
          className="stroke-zinc-200 dark:stroke-zinc-800"
        />
        <circle
          cx="150"
          cy="150"
          r={R}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - clamped)}
          className={pulse ? "ring-pulse" : ""}
          style={{ transition: "stroke-dashoffset 0.5s linear, stroke 0.5s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
