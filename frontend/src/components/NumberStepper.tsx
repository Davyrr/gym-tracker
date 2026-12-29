import { useId } from "react";

interface NumberStepperProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  step: number;
  min: number;
  inputMode: "decimal" | "numeric";
  unit?: string;
}

/** A number input with big − and + buttons, easy to hit with one thumb. */
export function NumberStepper({
  label,
  value,
  onChange,
  step,
  min,
  inputMode,
  unit,
}: NumberStepperProps) {
  const id = useId();

  const nudge = (direction: 1 | -1) => {
    const current = Number(value);
    const base = Number.isFinite(current) && value.trim() !== "" ? current : min;
    // Round to avoid floating-point leftovers like 82.49999999.
    const next = Math.max(min, Math.round((base + direction * step) * 100) / 100);
    onChange(String(next));
  };

  return (
    <div>
      <label htmlFor={id} className="text-muted mb-1 block text-xs font-medium">
        {label}
        {unit && ` (${unit})`}
      </label>
      <div className="flex">
        <button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          onClick={() => nudge(-1)}
          className="border-line-strong bg-raised hover:bg-line w-14 shrink-0 rounded-l-lg border border-r-0 text-lg font-medium"
        >
          −
        </button>
        <input
          id={id}
          inputMode={inputMode}
          className="number border-line-strong bg-canvas focus:border-accent w-full min-w-0 border px-1 py-1.5 text-center text-3xl focus:outline-none"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(",", "."))}
        />
        <button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          onClick={() => nudge(1)}
          className="border-line-strong bg-raised hover:bg-line w-14 shrink-0 rounded-r-lg border border-l-0 text-lg font-medium"
        >
          +
        </button>
      </div>
    </div>
  );
}
