/** The maths behind the progress chart, kept apart from the drawing. */

const DAY = 24 * 60 * 60 * 1000;

/** Round numbers that cover min to max, about `count` of them: 101-118 → 100, 105, ... 120. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) {
    // A flat line: leave some room around it.
    return niceTicks(Math.max(0, min - 5), max + 5, count);
  }
  const rough = (max - min) / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step =
    [1, 2, 5, 10].map((n) => n * magnitude).find((s) => s >= rough) ?? 10 * magnitude;

  const first = Math.floor(min / step);
  const last = Math.ceil(max / step);
  return Array.from({ length: last - first + 1 }, (_, i) =>
    // Multiplying by a step like 0.1 leaves rounding errors behind.
    Number(((first + i) * step).toFixed(6)),
  );
}

/** Up to `count` evenly spaced days from the first to the last (as UTC timestamps). */
export function dateTicks(first: number, last: number, count: number): number[] {
  const days = Math.round((last - first) / DAY);
  const gaps = Math.min(days, Math.max(1, count - 1));
  if (gaps === 0) return [first];
  return Array.from(
    { length: gaps + 1 },
    (_, i) => first + Math.round((i * days) / gaps) * DAY,
  );
}

/** The index of the value closest to `target`. */
export function nearestIndex(values: number[], target: number): number {
  let best = 0;
  values.forEach((value, i) => {
    if (Math.abs(value - target) < Math.abs((values[best] ?? 0) - target)) best = i;
  });
  return best;
}
