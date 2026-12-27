import { useState, type FormEvent } from "react";

import { useAddSet, useLastPerformance, useSuggestion } from "@/api/hooks";
import type { Suggestion, WorkoutSet } from "@/api/types";
import { formatDay, formatKg, plural } from "@/lib/format";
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

const toDraft = (set: { weight_kg: string; reps: number }): SetDraft => ({
  weight: formatKg(set.weight_kg),
  reps: String(set.reps),
  rpe: "",
});

/** Weight/reps/RPE entry for one exercise, with a suggestion and last-time hints. */
export function SetEntry({
  workoutId,
  exerciseId,
  exerciseName,
  sets,
  onLogged,
}: SetEntryProps) {
  const { data: last } = useLastPerformance(exerciseId, workoutId);
  const { data: suggestion, isError: noSuggestion } = useSuggestion(
    exerciseId,
    workoutId,
  );
  const addSet = useAddSet(workoutId);
  const lastLogged = sets.at(-1);

  // Until the user types, start from the set they just did, otherwise from the
  // suggestion, otherwise from an empty weight and 8 reps. Last time's first set
  // is only a fallback for when the suggestion can't be loaded: using it while
  // the suggestion is still on its way would make the numbers jump.
  const [draft, setDraft] = useState<SetDraft | null>(null);
  const start = lastLogged ?? suggestion ?? (noSuggestion ? last?.sets[0] : undefined);
  const values = draft ?? (start ? toDraft(start) : { weight: "", reps: "8", rpe: "" });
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
      {suggestion && (
        <SuggestionHint
          suggestion={suggestion}
          // Once you've started, the target is enough.
          showReason={!lastLogged}
          inUse={
            Number(values.weight) === Number(suggestion.weight_kg) &&
            Number(values.reps) === suggestion.reps
          }
          onUse={() => setDraft({ ...toDraft(suggestion), rpe: values.rpe })}
        />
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

interface SuggestionHintProps {
  suggestion: Suggestion;
  showReason: boolean;
  /** Whether the form already holds the suggested numbers. */
  inUse: boolean;
  onUse: () => void;
}

/** "82.5 kg × 8", or "15 reps" for a bodyweight exercise. */
function describeTarget({ weight_kg, reps }: Suggestion): string {
  return Number(weight_kg) === 0
    ? plural(reps, "rep")
    : `${formatKg(weight_kg)} kg × ${reps}`;
}

/** "Suggested: 82.5 kg × 8" with the reason, and a button to fill it in. */
function SuggestionHint({ suggestion, showReason, inUse, onUse }: SuggestionHintProps) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-emerald-50 px-3 py-2">
      <div>
        <p className="text-sm font-medium text-emerald-900">
          Suggested: {describeTarget(suggestion)}
        </p>
        {showReason && (
          <p className="mt-0.5 text-xs text-emerald-800">{suggestion.reason}</p>
        )}
      </div>
      {!inUse && (
        <button
          type="button"
          onClick={onUse}
          aria-label="Use suggestion"
          className="shrink-0 rounded-lg border border-emerald-600 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
        >
          Use
        </button>
      )}
    </div>
  );
}
