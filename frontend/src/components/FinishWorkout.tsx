import { useId, useState } from "react";
import { useNavigate } from "react-router";

import { useDiscardWorkout, useFinishWorkout } from "@/api/hooks";
import type { WorkoutDetail } from "@/api/types";
import { plural } from "@/lib/format";

/** Notes, "Finish workout" and "Discard workout" at the bottom of the screen. */
export function FinishWorkout({ workout }: { workout: WorkoutDetail }) {
  const [notes, setNotes] = useState(workout.notes);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const finish = useFinishWorkout(workout.id);
  const discard = useDiscardWorkout(workout.id);
  const navigate = useNavigate();
  const notesId = useId();
  const savingSet = workout.sets.some((s) => s.id < 0);
  const savedSets = workout.sets.filter((s) => s.id > 0).length;

  return (
    <section className="mt-8 border-t border-slate-200 pt-6">
      <label htmlFor={notesId} className="mb-1 block text-sm font-medium">
        Notes <span className="font-normal text-slate-400">(optional)</span>
      </label>
      <textarea
        id={notesId}
        rows={2}
        className="input"
        placeholder="How did it feel?"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
      />

      {finish.isError && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          Couldn't finish the workout. Try again.
        </p>
      )}
      <button
        type="button"
        className="btn-primary mt-3 w-full py-3 text-lg"
        disabled={savedSets === 0 || savingSet || finish.isPending}
        onClick={() => finish.mutate(notes)}
      >
        {finish.isPending ? "Finishing…" : "Finish workout"}
      </button>
      {savedSets === 0 && (
        <p className="mt-2 text-center text-sm text-slate-500">
          Log at least one set to finish.
        </p>
      )}

      <div className="mt-6 text-center text-sm">
        {confirmingDiscard ? (
          <div
            role="alertdialog"
            aria-label="Discard workout?"
            className="rounded-lg bg-red-50 p-3"
          >
            <p className="text-red-800">
              Discard this workout
              {savedSets > 0 && ` and its ${plural(savedSets, "set")}`}? This can't be
              undone.
            </p>
            <div className="mt-2 flex justify-center gap-2">
              <button
                type="button"
                className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-700"
                disabled={discard.isPending}
                onClick={() =>
                  discard.mutate(undefined, {
                    onSuccess: () => void navigate("/dashboard"),
                  })
                }
              >
                Yes, discard
              </button>
              <button
                type="button"
                className="btn-secondary px-3 py-1.5"
                onClick={() => setConfirmingDiscard(false)}
              >
                Keep it
              </button>
            </div>
            {discard.isError && (
              <p role="alert" className="mt-2 text-red-600">
                Couldn't discard the workout. Try again.
              </p>
            )}
          </div>
        ) : (
          <button
            type="button"
            className="text-slate-500 underline hover:text-red-600"
            onClick={() => setConfirmingDiscard(true)}
          >
            Discard workout
          </button>
        )}
      </div>
    </section>
  );
}
