import { describe, expect, it } from "vitest";

import { describeSets, validateSet } from "./sets";

describe("validateSet", () => {
  it("accepts a normal set and leaves RPE out when empty", () => {
    expect(validateSet({ weight: "82.5", reps: "6", rpe: "" })).toEqual({
      ok: true,
      set: { weight_kg: "82.5", reps: 6, rpe: null },
    });
  });

  it("accepts bodyweight (0 kg) and an RPE", () => {
    expect(validateSet({ weight: "0", reps: "12", rpe: "8.5" })).toEqual({
      ok: true,
      set: { weight_kg: "0", reps: 12, rpe: "8.5" },
    });
  });

  it.each([
    [{ weight: "", reps: "8", rpe: "" }, "Enter a weight"],
    [{ weight: "-5", reps: "8", rpe: "" }, "Enter a weight"],
    [{ weight: "abc", reps: "8", rpe: "" }, "Enter a weight"],
    [{ weight: "82.555", reps: "8", rpe: "" }, "at most 2 decimals"],
    [{ weight: "60", reps: "8", rpe: "8.25" }, "at most 1 decimal"],
    [{ weight: "60", reps: "0", rpe: "" }, "Reps must be"],
    [{ weight: "60", reps: "7.5", rpe: "" }, "Reps must be"],
    [{ weight: "60", reps: "8", rpe: "11" }, "RPE must be"],
  ])("rejects %o", (draft, message) => {
    const result = validateSet(draft);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(message);
  });
});

describe("describeSets", () => {
  it("collapses sets with the same weight", () => {
    const sets = [8, 8, 7].map((reps) => ({ weight_kg: "80.00", reps, rpe: null }));
    expect(describeSets(sets)).toBe("80 kg × 8, 8, 7");
  });

  it("lists each set when the weight changed", () => {
    expect(
      describeSets([
        { weight_kg: "80.00", reps: 8, rpe: null },
        { weight_kg: "82.50", reps: 6, rpe: null },
      ]),
    ).toBe("80 × 8, 82.5 × 6 (kg)");
  });

  it("is empty with no sets", () => {
    expect(describeSets([])).toBe("");
  });
});
