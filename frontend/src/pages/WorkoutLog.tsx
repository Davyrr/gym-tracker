import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";

import { ApiError } from "@/api/client";
import {
  usePlanSets,
  useRemoveExercise,
  useWorkout,
  useWorkoutRecords,
} from "@/api/hooks";
import type { NewRecord, WorkoutDetail } from "@/api/types";
import { ExercisePicker } from "@/components/ExercisePicker";
import { FinishWorkout } from "@/components/FinishWorkout";
import { MuscleMap } from "@/components/MuscleMap";
import { NewRecords } from "@/components/NewRecords";
import { RecordBanner } from "@/components/RecordBanner";
import { RestTimer } from "@/components/RestTimer";
import { SetEntry } from "@/components/SetEntry";
import { SetRow } from "@/components/SetRow";
import { SetsStepper } from "@/components/SetsStepper";
import { Block, Skeleton } from "@/components/Skeleton";
import { useRestTimer } from "@/hooks/useRestTimer";
import { buildExerciseBlocks, type ExerciseBlock } from "@/lib/exerciseBlocks";
import { formatDay, formatDuration, formatTime, plural } from "@/lib/format";
import { countMuscleSets, WORKOUT_STEPS } from "@/lib/muscles";
import { findBeatenRecord, type BeatenRecord } from "@/lib/records";

export function WorkoutLog() {
  const id = Number(useParams().id);
  const { data: workout, isPending, error } = useWorkout(id);

  if (isPending) {
    return (
      <Skeleton>
        <Block className="h-10 w-48" />
        <Block className="mt-6 h-72" />
      </Skeleton>
    );
  }
  const notFound = error instanceof ApiError && error.status === 404;
  // If only a refresh failed, keep showing the workout we already have.
  if (!workout || notFound) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted">
          {notFound ? "Workout not found." : "Couldn't load this workout."}
        </p>
        <Link to="/dashboard" className="text-accent mt-4 inline-block underline">
          Back to dashboard
        </Link>
      </div>
    );
  }
  return <WorkoutScreen workout={workout} />;
}

function WorkoutScreen({ workout }: { workout: WorkoutDetail }) {
  const [picking, setPicking] = useState(false);
  // A finished workout only shows what you did, not what you had planned.
  const blocks = buildExerciseBlocks(
    workout.sets,
    workout.is_active ? workout.exercises : [],
  );
  const records = useWorkoutRecords(workout.id);
  const [beaten, clearBeaten] = useBeatenRecord(records.data);
  const rest = useRestTimer(workout.id);

  return (
    <>
      <header>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h1>{workout.is_active ? "Workout in progress" : "Workout"}</h1>
          <p className="text-muted text-sm">
            {workout.is_active
              ? `Started ${formatTime(workout.started_at)}`
              : formatDay(workout.date)}
          </p>
        </div>
        {!workout.is_active && (
          <p className="text-muted mt-2 text-sm" aria-label="Workout summary">
            {workout.duration_seconds !== null &&
              `${formatDuration(workout.duration_seconds)} · `}
            {plural(workout.sets.length, "set")}
          </p>
        )}
        {!workout.is_active && workout.notes && (
          <p className="bg-raised text-ink mt-2 rounded-lg px-3 py-2 text-sm italic">
            {workout.notes}
          </p>
        )}
      </header>

      {!workout.is_active && records.data && <NewRecords records={records.data} />}
      {!workout.is_active && records.isError && !records.data && (
        <p className="text-muted mt-4 text-sm">
          Couldn't load the records from this workout.
        </p>
      )}

      {!workout.is_active && workout.sets.length > 0 && (
        <section className="card mt-4 p-4" aria-labelledby="muscles-heading">
          <h2 id="muscles-heading">Muscles trained</h2>
          <MuscleMap counts={countMuscleSets(workout.sets)} steps={WORKOUT_STEPS} />
        </section>
      )}

      {blocks.length === 0 ? (
        <p className="text-muted mt-8 text-center">
          Add your first exercise to start logging.
        </p>
      ) : (
        <div className="mt-6 space-y-4">
          {blocks.map((block) => (
            <ExerciseCard
              key={block.exerciseId}
              block={block}
              records={records.data ?? []}
              workoutId={workout.id}
              canLog={workout.is_active}
              onLogged={rest.start}
            />
          ))}
        </div>
      )}

      {workout.is_active && (
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="btn-secondary mt-6 w-full py-3"
        >
          + Add exercise
        </button>
      )}

      {workout.is_active && <FinishWorkout workout={workout} />}

      {workout.is_active && rest.remaining !== null && (
        <>
          <div className="h-20" aria-hidden="true" />
          <RestTimer
            remaining={rest.remaining}
            onAdjust={rest.adjust}
            onSkip={rest.stop}
          />
        </>
      )}

      {workout.is_active && <RecordBanner record={beaten} onDone={clearBeaten} />}

      {picking && <ExercisePicker workout={workout} onClose={() => setPicking(false)} />}
    </>
  );
}

/** The record that was beaten while this screen was open, until it's cleared. */
function useBeatenRecord(
  records: NewRecord[] | undefined,
): [BeatenRecord | null, () => void] {
  const [seen, setSeen] = useState(records);
  const [beaten, setBeaten] = useState<BeatenRecord | null>(null);

  if (records !== seen) {
    setSeen(records);
    // The first answer only says where things stood when the screen opened.
    const found = seen && records ? findBeatenRecord(seen, records) : null;
    if (found) setBeaten(found);
  }

  const clear = useCallback(() => setBeaten(null), []);
  return [beaten, clear];
}

interface ExerciseCardProps {
  block: ExerciseBlock;
  records: NewRecord[]; // from the whole workout
  workoutId: number;
  canLog: boolean;
  onLogged: () => void;
}

function ExerciseCard({
  block,
  records,
  workoutId,
  canLog,
  onLogged,
}: ExerciseCardProps) {
  const plan = usePlanSets(workoutId, block.exerciseId);
  // Show the number you just tapped while it's still being saved.
  const target = plan.isPending ? plan.variables : block.targetSets;
  const done = target !== null && block.sets.length >= target;

  return (
    <section
      className={`card p-4 ${done ? "border-accent" : ""}`}
      aria-label={block.name}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2>{block.name}</h2>
        {target !== null && (
          <SetsStepper value={target} onChange={(sets) => plan.mutate(sets)}>
            {done ? (
              <span className="text-accent font-semibold">
                Done, {plural(block.sets.length, "set")}
              </span>
            ) : (
              `Set ${block.sets.length + 1} of ${target}`
            )}
          </SetsStepper>
        )}
      </div>
      {plan.isError && (
        <p role="alert" className="text-danger mt-2 text-sm">
          Couldn't change the number of sets. Try again.
        </p>
      )}
      {block.sets.length === 0 ? (
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-muted text-sm">No sets yet.</p>
          {canLog && <RemoveExercise workoutId={workoutId} block={block} />}
        </div>
      ) : (
        <ol className="mt-2 text-sm">
          {block.sets.map((set, index) => (
            <SetRow
              key={set.order} // the id changes once the set is saved
              set={set}
              number={index + 1}
              workoutId={workoutId}
              records={records.filter((r) => r.set_id === set.id).map((r) => r.kind)}
            />
          ))}
        </ol>
      )}
      {canLog && (
        <SetEntry
          workoutId={workoutId}
          exerciseId={block.exerciseId}
          exerciseName={block.name}
          sets={block.sets}
          done={done}
          onLogged={onLogged}
        />
      )}
    </section>
  );
}

/** For an exercise that was added by mistake or skipped. */
function RemoveExercise({
  workoutId,
  block,
}: {
  workoutId: number;
  block: ExerciseBlock;
}) {
  const remove = useRemoveExercise(workoutId, block.exerciseId);
  return (
    <div className="flex items-center gap-2 text-sm">
      {remove.isError && (
        <p role="alert" className="text-danger">
          Couldn't remove it.
        </p>
      )}
      <button
        type="button"
        aria-label={`Remove ${block.name}`}
        className="text-muted hover:text-danger py-1 underline"
        disabled={remove.isPending}
        onClick={() => remove.mutate()}
      >
        Remove
      </button>
    </div>
  );
}
