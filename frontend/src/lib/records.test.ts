import { describe, expect, it } from "vitest";

import { bench, makeRecord, squat } from "@/test/fixtures";

import { findBeatenRecord, formatRecordValue, groupRecords } from "./records";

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

describe("findBeatenRecord", () => {
  const record80 = makeRecord({ value: "80.00", previous: "77.50", set_id: 1 });
  const record85 = makeRecord({ value: "85.00", previous: "77.50", set_id: 2 });

  it("counts from the old best for the first record of a workout", () => {
    expect(findBeatenRecord([], [record80])).toMatchObject({
      from: "77.50",
      to: "80.00",
    });
  });

  it("counts from the record set earlier in the same workout", () => {
    expect(findBeatenRecord([record80], [record85])).toMatchObject({
      from: "80.00",
      to: "85.00",
    });
  });

  it("ignores a lower record that comes back, and no change at all", () => {
    expect(findBeatenRecord([record85], [record80])).toBeNull();
    expect(findBeatenRecord([record85], [record85])).toBeNull();
    expect(findBeatenRecord([record85], [])).toBeNull();
  });

  it("shows the heaviest weight first when a set broke two records", () => {
    const oneRm = makeRecord({ kind: "estimated_1rm", value: "107.7", set_id: 2 });
    expect(findBeatenRecord([], [record85, oneRm])).toMatchObject({ kind: "weight" });
  });
});
