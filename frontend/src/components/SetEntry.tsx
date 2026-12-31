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
  /** Whether the planned number of sets is reached. You can still log more. */
  done?: boolean;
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
  done = false,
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
    <form onSubmit={handleSubmit} className="border-line mt-3 border-t pt-3">
      {last && (
        <p className="text-muted mb-2 text-xs">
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
      {/* On a phone the weight gets its own row, so the buttons stay easy to hit. */}
      <div className="grid grid-cols-[1fr_4.5rem] gap-2 *:first:col-span-2 sm:grid-cols-[1fr_1fr_4.5rem] sm:*:first:col-span-1">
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
          <label className="text-muted mb-1 block text-xs font-medium">
            RPE
            <input
              inputMode="decimal"
              placeholder="–"
              className="number border-line-strong bg-canvas text-ink placeholder:text-faint focus:border-accent mt-1 w-full rounded-lg border px-1 py-1.5 text-center text-3xl focus:outline-none"
              value={values.rpe}
              onChange={(e) => update("rpe")(e.target.value.replace(",", "."))}
            />
          </label>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-danger mt-2 text-sm">
          {error}
        </p>
      )}

      <div className="mt-3 flex gap-2">
        <button
          type="submit"
          className={`${done ? "btn-secondary" : "btn-primary"} flex-1 py-3`}
        >
          {done ? "Log extra set" : "Log set"}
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
    <div className="bg-accent-soft mb-3 flex items-center justify-between gap-3 rounded-lg px-3 py-2">
      <div>
        <p className="text-ink text-sm font-medium">
          Suggested: {describeTarget(suggestion)}
        </p>
        {showReason && <p className="text-ink mt-0.5 text-xs">{suggestion.reason}</p>}
      </div>
      {!inUse && (
        <button
          type="button"
          onClick={onUse}
          aria-label="Use suggestion"
          className="border-accent text-accent hover:bg-accent hover:text-on-accent shrink-0 rounded-lg border px-4 py-2 text-sm font-medium"
        >
          Use
        </button>
      )}
    </div>
  );
}
