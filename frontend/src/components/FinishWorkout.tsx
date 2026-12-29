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
    <section className="border-line mt-8 border-t pt-6">
      <label htmlFor={notesId} className="mb-1 block text-sm font-medium">
        Notes <span className="text-faint font-normal">(optional)</span>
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
        <p role="alert" className="text-danger mt-2 text-sm">
          Couldn't finish the workout. Try again.
        </p>
      )}
      <button
        type="button"
        className="btn-primary font-display mt-3 w-full py-3 text-xl"
        disabled={savedSets === 0 || savingSet || finish.isPending}
        onClick={() => finish.mutate(notes)}
      >
        {finish.isPending ? "Finishing…" : "Finish workout"}
      </button>
      {savedSets === 0 && (
        <p className="text-muted mt-2 text-center text-sm">
          Log at least one set to finish.
        </p>
      )}

      <div className="mt-6 text-center text-sm">
        {confirmingDiscard ? (
          <div
            role="alertdialog"
            aria-label="Discard workout?"
            className="bg-danger-soft rounded-lg p-3"
          >
            <p className="text-ink">
              Discard this workout
              {savedSets > 0 && ` and its ${plural(savedSets, "set")}`}? This can't be
              undone.
            </p>
            <div className="mt-2 flex justify-center gap-2">
              <button
                type="button"
                className="bg-danger-solid rounded-lg px-3 py-1.5 font-medium text-white hover:brightness-110"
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
              <p role="alert" className="text-danger mt-2">
                Couldn't discard the workout. Try again.
              </p>
            )}
          </div>
        ) : (
          <button
            type="button"
            className="text-muted hover:text-danger underline"
            onClick={() => setConfirmingDiscard(true)}
          >
            Discard workout
          </button>
        )}
      </div>
    </section>
  );
}
