import { useState, type FormEvent } from "react";

import { useAddSet, useLastPerformance } from "@/api/hooks";
import type { WorkoutSet } from "@/api/types";
import { formatDay, formatKg } from "@/lib/format";
import { describeSets, validateSet, type SetDraft } from "@/lib/sets";

import { NumberStepper } from "./NumberStepper";

interface SetEntryProps {
  workoutId: number;
  exerciseId: number;
  exerciseName: string;
  /** Sets already logged for this exercise in this workout. */
  sets: WorkoutSet[];
  /** Called whenever a set is logged, e.g. to start the rest timer. */
  onLogged?: () => void;
}

/** Weight/reps/RPE entry for one exercise, with "Same again" and last-time hints. */
export function SetEntry({
  workoutId,
  exerciseId,
  exerciseName,
  sets,
  onLogged,
}: SetEntryProps) {
  const { data: last } = useLastPerformance(exerciseId, workoutId);
  const addSet = useAddSet(workoutId);
  const lastLogged = sets.at(-1);

  // Until the user types, suggest values: the set they just did, otherwise
  // their first set from last time, otherwise an empty weight and 8 reps.
  const [draft, setDraft] = useState<SetDraft | null>(null);
  const suggestion: SetDraft = lastLogged
    ? { weight: formatKg(lastLogged.weight_kg), reps: String(lastLogged.reps), rpe: "" }
    : last?.sets[0]
      ? {
          weight: formatKg(last.sets[0].weight_kg),
          reps: String(last.sets[0].reps),
          rpe: "",
        }
      : { weight: "", reps: "8", rpe: "" };
  const values = draft ?? suggestion;
  const update = (field: keyof SetDraft) => (value: string) =>
    setDraft({ ...values, [field]: value });

  const [error, setError] = useState<string | null>(null);

  const log = async (set: { weight_kg: string; reps: number; rpe: string | null }) => {
    setError(null);
    onLogged?.();
    try {
      await addSet.mutateAsync({
        exercise: exerciseId,
        exercise_name: exerciseName,
        ...set,
      });
    } catch {
      setError("Couldn't save that set. Check your connection and try again.");
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const result = validateSet(values);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    void log(result.set);
    // Keep the same numbers for the next set, which is usually what you want.
    setDraft({ ...values, rpe: "" });
  };

  return (
    <form onSubmit={handleSubmit} className="mt-3 border-t border-slate-100 pt-3">
      {last && (
        <p className="mb-2 text-xs text-slate-500">
          Last time ({formatDay(last.date)}): {describeSets(last.sets)}
        </p>
      )}
      <div className="grid grid-cols-[1fr_1fr_4.5rem] gap-2">
        <NumberStepper
          label="Weight"
          unit="kg"
          value={values.weight}
          onChange={update("weight")}
          step={2.5}
          min={0}
          inputMode="decimal"
        />
        <NumberStepper
          label="Reps"
          value={values.reps}
          onChange={update("reps")}
          step={1}
          min={1}
          inputMode="numeric"
        />
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">
            RPE
            <input
              inputMode="decimal"
              placeholder="–"
              className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-center text-lg font-normal text-slate-800 focus:border-emerald-500 focus:outline-none"
              value={values.rpe}
              onChange={(e) => update("rpe")(e.target.value.replace(",", "."))}
            />
          </label>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="mt-3 flex gap-2">
        <button type="submit" className="btn-primary flex-1 py-3">
          Log set
        </button>
        {lastLogged && (
          <button
            type="button"
            className="btn-secondary py-3"
            onClick={() =>
              void log({
                weight_kg: formatKg(lastLogged.weight_kg),
                reps: lastLogged.reps,
                rpe: lastLogged.rpe,
              })
            }
          >
            Same again
          </button>
        )}
      </div>
    </form>
  );
}
