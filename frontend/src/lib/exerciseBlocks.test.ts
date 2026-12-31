import { describe, expect, it } from "vitest";

import { makePlan, makeSet, squat } from "@/test/fixtures";

import { buildExerciseBlocks } from "./exerciseBlocks";

describe("buildExerciseBlocks", () => {
  it("groups sets by exercise in the order exercises were first logged", () => {
    const sets = [
      makeSet({ id: 1, order: 1, exercise: squat.id, exercise_name: squat.name }),
      makeSet({ id: 2, order: 2 }),
      makeSet({ id: 3, order: 3, exercise: squat.id, exercise_name: squat.name }),
    ];

    const blocks = buildExerciseBlocks(sets);

    expect(blocks.map((b) => b.name)).toEqual(["Back Squat", "Bench Press"]);
    expect(blocks[0]?.sets.map((s) => s.id)).toEqual([1, 3]);
  });

  it("sorts by order even if the sets arrive shuffled", () => {
    const sets = [makeSet({ id: 2, order: 2 }), makeSet({ id: 1, order: 1 })];
    expect(buildExerciseBlocks(sets)[0]?.sets.map((s) => s.id)).toEqual([1, 2]);
  });

  it("adds planned exercises without sets at the end, without duplicates", () => {
    const blocks = buildExerciseBlocks(
      [makeSet()],
      [
        makePlan({ target_sets: 4 }),
        makePlan({ exercise: squat.id, exercise_name: squat.name, target_sets: 5 }),
      ],
    );
    expect(blocks.map((b) => [b.name, b.sets.length, b.targetSets])).toEqual([
      ["Bench Press", 1, 4],
      ["Back Squat", 0, 5],
    ]);
  });

  it("has no target for an exercise without a plan", () => {
    expect(buildExerciseBlocks([makeSet()])[0]?.targetSets).toBeNull();
  });
});
