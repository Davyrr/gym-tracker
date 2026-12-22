import { useEffect, useRef } from "react";

import { formatClock } from "@/hooks/useRestTimer";

interface RestTimerProps {
  remaining: number;
  onAdjust: (deltaSeconds: number) => void;
  onSkip: () => void;
}

/** A bar pinned to the bottom of the screen while you rest between sets. */
export function RestTimer({ remaining, onAdjust, onSkip }: RestTimerProps) {
  const done = remaining <= 0;

  // Buzz once when the rest is over (on phones that support it).
  const buzzed = useRef(false);
  useEffect(() => {
    if (done && !buzzed.current) {
      buzzed.current = true;
      navigator.vibrate?.([200, 100, 200]);
    }
    if (!done) buzzed.current = false;
  }, [done]);

  const button = "rounded-lg px-3 py-2 text-sm font-medium";

  return (
    <div
      role="timer"
      aria-label="Rest timer"
      className={`fixed inset-x-0 bottom-0 z-10 border-t px-4 py-3 shadow-lg ${
        done
          ? "border-emerald-700 bg-emerald-600 text-white"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="mx-auto flex max-w-3xl items-center gap-3">
        <div className="flex-1">
          <p className={`text-xs ${done ? "text-emerald-100" : "text-slate-500"}`}>
            {done ? "Rest over, next set!" : "Rest"}
          </p>
          <p className="text-2xl font-bold tabular-nums">{formatClock(remaining)}</p>
        </div>
        {!done && (
          <>
            <button
              type="button"
              aria-label="15 seconds less"
              className={`${button} bg-slate-100 hover:bg-slate-200`}
              onClick={() => onAdjust(-15)}
            >
              −15s
            </button>
            <button
              type="button"
              aria-label="15 seconds more"
              className={`${button} bg-slate-100 hover:bg-slate-200`}
              onClick={() => onAdjust(15)}
            >
              +15s
            </button>
          </>
        )}
        <button
          type="button"
          className={`${button} ${done ? "bg-white text-emerald-700" : "text-slate-500"}`}
          onClick={onSkip}
        >
          {done ? "Dismiss" : "Skip"}
        </button>
      </div>
    </div>
  );
}
