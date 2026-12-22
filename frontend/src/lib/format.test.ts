import { describe, expect, it } from "vitest";

import { formatDuration, formatKg, formatVolume } from "./format";

describe("format helpers", () => {
  it.each([
    ["80.00", "80"],
    ["82.50", "82.5"],
    ["0.00", "0"],
  ])("formatKg(%s) = %s", (input, output) => {
    expect(formatKg(input)).toBe(output);
  });

  it.each([
    [20, "1 min"],
    [52 * 60, "52 min"],
    [60 * 60, "1 h"],
    [75 * 60, "1 h 15 min"],
  ])("formatDuration(%i) = %s", (seconds, text) => {
    expect(formatDuration(seconds)).toBe(text);
  });

  it("adds up weight × reps", () => {
    expect(
      formatVolume([
        { weight_kg: "100.00", reps: 5 },
        { weight_kg: "82.50", reps: 8 },
        { weight_kg: "0.00", reps: 12 },
      ]),
    ).toBe("1,160 kg");
  });
});
