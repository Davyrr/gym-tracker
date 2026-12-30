import { describe, expect, it } from "vitest";

import { makeSet } from "@/test/fixtures";

import { countMuscleSets, muscleLevels, WEEK_STEPS } from "./muscles";

const count = (muscle_group: string, sets: number) => ({
  muscle_group,
  label: muscle_group,
  sets,
});

describe("muscleLevels", () => {
  it.each([
    [0, 0],
    [1, 1],
    [4, 1],
    [5, 2],
    [9, 2],
    [10, 3],
    [30, 3],
  ])("%i sets in a week is level %i", (sets, level) => {
    expect(muscleLevels([count("chest", sets)], WEEK_STEPS).chest).toBe(level);
  });

  it("adds full body sets to every muscle", () => {
    const levels = muscleLevels([count("full_body", 3), count("back", 2)], WEEK_STEPS);
    expect(levels).toMatchObject({ back: 2, calves: 1 });
  });
});

describe("countMuscleSets", () => {
  it("counts per muscle, most first", () => {
    const quads = { muscle_group: "quads", muscle_group_label: "Quads" };
    expect(countMuscleSets([makeSet(), makeSet(quads), makeSet(quads)])).toEqual([
      { muscle_group: "quads", label: "Quads", sets: 2 },
      { muscle_group: "chest", label: "Chest", sets: 1 },
    ]);
  });
});
