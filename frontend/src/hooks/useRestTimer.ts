import { useCallback, useEffect, useState } from "react";

export const DEFAULT_REST_SECONDS = 90;
const MIN_REST = 15;
const MAX_REST = 600;

// Browser storage can be missing or blocked (private mode), so every access is guarded.
function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Not being able to remember the timer is fine; it still works for this visit.
  }
}

const durationKey = "rest-seconds";
const endKey = (workoutId: number) => `rest-ends-at:${workoutId}`;

function clamp(seconds: number) {
  return Math.min(MAX_REST, Math.max(MIN_REST, seconds));
}

/**
 * A rest countdown that survives reloads and a locked phone: it stores the
 * moment the rest ends, not a number of seconds left, and works out the
 * remaining time from the clock each time it ticks.
 */
export function useRestTimer(workoutId: number) {
  const [duration, setDuration] = useState(() => {
    const saved = Number(read(durationKey));
    return Number.isFinite(saved) && saved > 0 ? clamp(saved) : DEFAULT_REST_SECONDS;
  });
  const [endsAt, setEndsAt] = useState<number | null>(() => {
    const saved = Number(read(endKey(workoutId)));
    // Ignore a stale timer from long ago.
    return saved && saved > Date.now() - 10 * 60_000 ? saved : null;
  });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [endsAt]);

  useEffect(
    () => write(endKey(workoutId), endsAt === null ? null : String(endsAt)),
    [workoutId, endsAt],
  );

  const start = useCallback(() => {
    const at = Date.now();
    setNow(at);
    setEndsAt(at + duration * 1000);
  }, [duration]);

  /** Add or take away time, and remember the new length for next time. */
  const adjust = useCallback(
    (deltaSeconds: number) => {
      const next = clamp(duration + deltaSeconds);
      setDuration(next);
      write(durationKey, String(next));
      setEndsAt((current) =>
        current === null ? null : current + (next - duration) * 1000,
      );
    },
    [duration],
  );

  const stop = useCallback(() => setEndsAt(null), []);

  const remaining = endsAt === null ? null : Math.ceil((endsAt - now) / 1000);
  return { duration, remaining, running: endsAt !== null, start, adjust, stop };
}

/** 83 → "1:23", 5 → "0:05", -12 → "+0:12" (time past the end of the rest). */
export function formatClock(seconds: number): string {
  const sign = seconds < 0 ? "+" : "";
  const abs = Math.abs(seconds);
  return `${sign}${Math.floor(abs / 60)}:${String(abs % 60).padStart(2, "0")}`;
}
