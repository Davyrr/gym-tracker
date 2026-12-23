import { afterEach, describe, expect, it, vi } from "vitest";

import { formatDuration, formatKg, formatVolume, plural } from "./format";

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

describe("plural", () => {
  it.each([
    [0, "0 sets"],
    [1, "1 set"],
    [3, "3 sets"],
  ])("plural(%i) = %s", (count, text) => {
    expect(plural(count, "set")).toBe(text);
  });
});

describe("formatDay", () => {
  afterEach(() => vi.unstubAllEnvs());

  it.each(["America/Los_Angeles", "Europe/Prague", "Pacific/Auckland"])(
    "shows the same day in %s",
    async (timeZone) => {
      vi.stubEnv("TZ", timeZone);
      vi.resetModules(); // the formatter is created when the module loads
      const { formatDay } = await import("./format");
      expect(formatDay("2026-12-21")).toBe("Mon 21 Dec");
    },
  );
});
