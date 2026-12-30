import { useCallback, useState } from "react";
import { Link, useParams } from "react-router";

import { ApiError } from "@/api/client";
import { useWorkout, useWorkoutRecords } from "@/api/hooks";
import type { Exercise, NewRecord, WorkoutDetail } from "@/api/types";
import { ExercisePicker } from "@/components/ExercisePicker";
import { FinishWorkout } from "@/components/FinishWorkout";
import { MuscleMap } from "@/components/MuscleMap";
import { NewRecords } from "@/components/NewRecords";
import { RecordBanner } from "@/components/RecordBanner";
import { RestTimer } from "@/components/RestTimer";
import { SetEntry } from "@/components/SetEntry";
import { SetRow } from "@/components/SetRow";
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
  // Exercises picked in this session that don't have a logged set yet.
  const [pending, setPending] = useState<{ id: number; name: string }[]>([]);
  const [picking, setPicking] = useState(false);
  const blocks = buildExerciseBlocks(workout.sets, pending);
  const records = useWorkoutRecords(workout.id);
  const [beaten, clearBeaten] = useBeatenRecord(records.data);
  const rest = useRestTimer(workout.id);

  const handlePick = (exercise: Exercise) => {
    setPending((current) =>
      current.some((e) => e.id === exercise.id)
        ? current
        : [...current, { id: exercise.id, name: exercise.name }],
    );
    setPicking(false);
  };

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

      {picking && (
        <ExercisePicker onPick={handlePick} onClose={() => setPicking(false)} />
      )}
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
  return (
    <section className="card p-4" aria-label={block.name}>
      <h2>{block.name}</h2>
      {block.sets.length === 0 ? (
        <p className="text-muted mt-2 text-sm">No sets yet.</p>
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
          onLogged={onLogged}
        />
      )}
    </section>
  );
}
