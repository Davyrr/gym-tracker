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
        done ? "border-accent bg-accent text-on-accent" : "border-line bg-raised"
      }`}
    >
      <div className="mx-auto flex max-w-3xl items-center gap-3">
        <div className="flex-1">
          <p className={`text-xs ${done ? "text-on-accent" : "text-muted"}`}>
            {done ? "Rest over" : "Rest"}
          </p>
          <p className="number text-4xl leading-none">{formatClock(remaining)}</p>
        </div>
        {!done && (
          <>
            <button
              type="button"
              aria-label="15 seconds less"
              className={`${button} border-line-strong hover:bg-line border`}
              onClick={() => onAdjust(-15)}
            >
              −15s
            </button>
            <button
              type="button"
              aria-label="15 seconds more"
              className={`${button} border-line-strong hover:bg-line border`}
              onClick={() => onAdjust(15)}
            >
              +15s
            </button>
          </>
        )}
        <button
          type="button"
          className={`${button} ${done ? "bg-on-accent text-accent" : "text-muted"}`}
          onClick={onSkip}
        >
          {done ? "Dismiss" : "Skip"}
        </button>
      </div>
    </div>
  );
}
