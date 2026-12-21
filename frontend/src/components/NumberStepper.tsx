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
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-500">
        {label}
        {unit && ` (${unit})`}
      </label>
      <div className="flex">
        <button
          type="button"
          aria-label={`Decrease ${label.toLowerCase()}`}
          onClick={() => nudge(-1)}
          className="w-11 rounded-l-lg border border-r-0 border-slate-300 bg-slate-50 text-lg font-medium hover:bg-slate-100"
        >
          −
        </button>
        <input
          id={id}
          inputMode={inputMode}
          className="w-full min-w-0 border border-slate-300 px-2 py-2 text-center text-lg focus:border-emerald-500 focus:outline-none"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(",", "."))}
        />
        <button
          type="button"
          aria-label={`Increase ${label.toLowerCase()}`}
          onClick={() => nudge(1)}
          className="w-11 rounded-r-lg border border-l-0 border-slate-300 bg-slate-50 text-lg font-medium hover:bg-slate-100"
        >
          +
        </button>
      </div>
    </div>
  );
}
