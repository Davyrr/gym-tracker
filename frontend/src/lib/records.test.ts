import { describe, expect, it } from "vitest";

import { bench, makeRecord, squat } from "@/test/fixtures";

import { formatRecordValue, groupRecords } from "./records";

describe("formatRecordValue", () => {
  it.each([
    ["weight", "82.50", "82.5 kg"],
    ["estimated_1rm", "104.0", "104 kg"],
    ["reps", "12", "12 reps"],
    ["reps", "1", "1 rep"],
  ] as const)("%s %s = %s", (kind, value, text) => {
    expect(formatRecordValue(kind, value)).toBe(text);
  });
});

describe("groupRecords", () => {
  it("puts an exercise's records together, in the order they came in", () => {
    const groups = groupRecords([
      makeRecord({ exercise: squat.id, exercise_name: squat.name }),
      makeRecord({ kind: "weight" }),
      makeRecord({ kind: "estimated_1rm" }),
    ]);

    expect(groups.map((g) => [g.exerciseId, g.name, g.records.length])).toEqual([
      [squat.id, squat.name, 1],
      [bench.id, bench.name, 2],
    ]);
  });
});
