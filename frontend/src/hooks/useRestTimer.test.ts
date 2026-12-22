import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_REST_SECONDS, formatClock, useRestTimer } from "./useRestTimer";

describe("formatClock", () => {
  it.each([
    [90, "1:30"],
    [65, "1:05"],
    [5, "0:05"],
    [0, "0:00"],
    [-12, "+0:12"],
  ])("formatClock(%i) = %s", (seconds, text) => {
    expect(formatClock(seconds)).toBe(text);
  });
});

describe("useRestTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-22T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  it("is idle until started", () => {
    const { result } = renderHook(() => useRestTimer(7));
    expect(result.current.running).toBe(false);
    expect(result.current.remaining).toBeNull();
    expect(result.current.duration).toBe(DEFAULT_REST_SECONDS);
  });

  it("counts down from the rest length and past zero", () => {
    const { result } = renderHook(() => useRestTimer(7));

    act(() => result.current.start());
    expect(result.current.remaining).toBe(90);

    advance(30_000);
    expect(result.current.remaining).toBe(60);

    advance(70_000);
    expect(result.current.remaining).toBe(-10);
  });

  it("adds or removes 15 seconds and remembers the new length", () => {
    const { result } = renderHook(() => useRestTimer(7));
    act(() => result.current.start());

    act(() => result.current.adjust(15));
    expect(result.current.remaining).toBe(105);
    act(() => result.current.adjust(-15));
    act(() => result.current.adjust(-15));
    expect(result.current.remaining).toBe(75);

    // A new timer, e.g. on the next visit, starts with the adjusted length.
    const next = renderHook(() => useRestTimer(8));
    expect(next.result.current.duration).toBe(75);
  });

  it("never goes below 15 seconds", () => {
    const { result } = renderHook(() => useRestTimer(7));
    for (let i = 0; i < 20; i++) act(() => result.current.adjust(-15));
    expect(result.current.duration).toBe(15);
  });

  it("stops when skipped", () => {
    const { result } = renderHook(() => useRestTimer(7));
    act(() => result.current.start());
    act(() => result.current.stop());
    expect(result.current.running).toBe(false);
  });

  it("keeps running after a reload of the page", () => {
    const first = renderHook(() => useRestTimer(7));
    act(() => first.result.current.start());
    advance(20_000);
    first.unmount();

    const reloaded = renderHook(() => useRestTimer(7));
    expect(reloaded.result.current.remaining).toBe(70);
  });

  it("forgets a timer from long ago", () => {
    const first = renderHook(() => useRestTimer(7));
    act(() => first.result.current.start());
    first.unmount();

    vi.setSystemTime(new Date("2026-12-22T16:00:00Z"));
    expect(renderHook(() => useRestTimer(7)).result.current.running).toBe(false);
  });
});
