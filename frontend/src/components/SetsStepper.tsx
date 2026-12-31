import type { ReactNode } from "react";

import { MAX_TARGET_SETS } from "@/lib/sets";

interface SetsStepperProps {
  value: number;
  onChange: (value: number) => void;
  /** What to show between the buttons, such as "Set 2 of 4". */
  children: ReactNode;
}

/** Small − and + buttons for the planned number of sets. */
export function SetsStepper({ value, onChange, children }: SetsStepperProps) {
  const button =
    "border-line-strong bg-raised hover:bg-line size-10 shrink-0 rounded-lg border text-lg font-medium disabled:opacity-40";
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Plan one set less"
        className={button}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <p className="min-w-20 text-center text-sm font-medium" aria-live="polite">
        {children}
      </p>
      <button
        type="button"
        aria-label="Plan one set more"
        className={button}
        disabled={value >= MAX_TARGET_SETS}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
