import { describe, expect, it } from "vitest";

import { dateTicks, nearestIndex, niceTicks } from "./chart";

describe("niceTicks", () => {
  it.each([
    [101.3, 118, [100, 105, 110, 115, 120]],
    [100, 100, [95, 100, 105]],
    [1, 1.3, [1, 1.1, 1.2, 1.3]],
    [2, 2, [0, 2, 4, 6, 8]],
  ])("covers %d to %d", (min, max, ticks) => {
    expect(niceTicks(min, max)).toEqual(ticks);
  });
});

describe("dateTicks", () => {
  const day = (iso: string) => Date.parse(iso);
  const iso = (ticks: number[]) =>
    ticks.map((t) => new Date(t).toISOString().slice(0, 10));

  it("spreads whole days from the first to the last", () => {
    expect(iso(dateTicks(day("2026-12-01"), day("2026-12-22"), 4))).toEqual([
      "2026-12-01",
      "2026-12-08",
      "2026-12-15",
      "2026-12-22",
    ]);
  });

  it("never repeats a day when there are only a few", () => {
    expect(iso(dateTicks(day("2026-12-01"), day("2026-12-03"), 6))).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
    ]);
    expect(iso(dateTicks(day("2026-12-01"), day("2026-12-01"), 6))).toEqual([
      "2026-12-01",
    ]);
  });
});

describe("nearestIndex", () => {
  it.each([
    [-50, 0],
    [14, 0],
    [16, 1],
    [500, 2],
  ])("for %d it is %d", (target, index) => {
    expect(nearestIndex([10, 20, 60], target)).toBe(index);
  });
});
