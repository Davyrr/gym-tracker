import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { RestTimer } from "./RestTimer";

describe("RestTimer", () => {
  it("shows the countdown with ±15s buttons while resting", () => {
    render(<RestTimer remaining={75} onAdjust={vi.fn()} onSkip={vi.fn()} />);
    expect(screen.getByRole("timer")).toHaveTextContent("Rest1:15");
    expect(screen.getByRole("button", { name: "15 seconds more" })).toBeInTheDocument();
  });

  it("says when the rest is over and buzzes the phone once", () => {
    const vibrate = vi.fn();
    vi.stubGlobal("navigator", { ...navigator, vibrate });
    const { rerender } = render(
      <RestTimer remaining={0} onAdjust={vi.fn()} onSkip={vi.fn()} />,
    );
    rerender(<RestTimer remaining={-1} onAdjust={vi.fn()} onSkip={vi.fn()} />);

    expect(screen.getByRole("timer")).toHaveTextContent("Rest over, next set!");
    expect(screen.getByRole("button", { name: "Dismiss" })).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "15 seconds more" }),
    ).not.toBeInTheDocument();
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});
