import { useState } from "react";

import { useLastPerformance, usePlanSets } from "@/api/hooks";
import type { Exercise } from "@/api/types";
import { plural } from "@/lib/format";
import { DEFAULT_TARGET_SETS, MAX_TARGET_SETS } from "@/lib/sets";

import { SetsStepper } from "./SetsStepper";

interface PlanSetsProps {
  workoutId: number;
  exercise: Exercise;
  onBack: () => void;
  onAdded: () => void;
}

/** The second step of adding an exercise: how many sets are you going to do? */
export function PlanSets({ workoutId, exercise, onBack, onAdded }: PlanSetsProps) {
  const { data: last, isPending: loading } = useLastPerformance(exercise.id, workoutId);
  const plan = usePlanSets(workoutId, exercise.id);

  // Start from what you did last time, until you change it.
  const [chosen, setChosen] = useState<number | null>(null);
  const lastCount = last?.sets.length;
  const sets = chosen ?? Math.min(lastCount ?? DEFAULT_TARGET_SETS, MAX_TARGET_SETS);

  return (
    <div className="p-4">
      <div className="flex items-center justify-between gap-3">
        <h2>{exercise.name}</h2>
        <button
          type="button"
          onClick={onBack}
          className="text-muted px-2 text-sm"
          autoFocus
        >
          Back
        </button>
      </div>
      <p className="text-muted mt-1 text-sm">
        How many sets are you going to do? You can change it later.
      </p>
      <div className="my-6 flex flex-col items-center gap-2">
        {/* Hidden while loading, so the number doesn't jump under your thumb. */}
        <div className={loading ? "invisible" : ""}>
          <SetsStepper value={sets} onChange={setChosen}>
            <span className="number text-3xl">{plural(sets, "set")}</span>
          </SetsStepper>
        </div>
        <p className="text-muted h-5 text-sm">
          {lastCount !== undefined && `Last time: ${plural(lastCount, "set")}`}
        </p>
      </div>
      {plan.isError && (
        <p role="alert" className="text-danger mb-2 text-sm">
          Couldn't add the exercise. Check your connection and try again.
        </p>
      )}
      <button
        type="button"
        className="btn-primary w-full py-3"
        disabled={loading || plan.isPending}
        onClick={() => plan.mutate(sets, { onSuccess: onAdded })}
      >
        {plan.isPending ? "Adding…" : "Add exercise"}
      </button>
    </div>
  );
}
