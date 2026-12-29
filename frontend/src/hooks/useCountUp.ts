import { useEffect, useState } from "react";

const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Counts from one number to another, fast at first and slowing down at the end. */
export function useCountUp(from: number, to: number, durationMs: number): number {
  const [value, setValue] = useState(() => (reducedMotion() ? to : from));

  useEffect(() => {
    if (reducedMotion()) return;
    let frame = 0;
    let start: number | null = null;
    const tick = (now: number) => {
      start ??= now;
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - (1 - progress) ** 3;
      setValue(progress === 1 ? to : from + (to - from) * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to, durationMs]);

  return value;
}
