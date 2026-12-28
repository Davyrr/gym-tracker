import { useState } from "react";
import { Link, useParams } from "react-router";

import { ApiError } from "@/api/client";
import { useWorkout, useWorkoutRecords } from "@/api/hooks";
import type { Exercise, NewRecord, WorkoutDetail } from "@/api/types";
import { ExercisePicker } from "@/components/ExercisePicker";
import { FinishWorkout } from "@/components/FinishWorkout";
import { NewRecords } from "@/components/NewRecords";
import { RestTimer } from "@/components/RestTimer";
import { SetEntry } from "@/components/SetEntry";
import { SetRow } from "@/components/SetRow";
import { Spinner } from "@/components/Spinner";
import { useRestTimer } from "@/hooks/useRestTimer";
import { buildExerciseBlocks, type ExerciseBlock } from "@/lib/exerciseBlocks";
import {
  formatDay,
  formatDuration,
  formatTime,
  formatVolume,
  plural,
} from "@/lib/format";

export function WorkoutLog() {
  const id = Number(useParams().id);
  const { data: workout, isPending, error } = useWorkout(id);

  if (isPending) return <Spinner />;
  const notFound = error instanceof ApiError && error.status === 404;
  // If only a refresh failed, keep showing the workout we already have.
  if (!workout || notFound) {
    return (
      <div className="py-12 text-center">
        <p className="text-slate-600">
          {notFound ? "Workout not found." : "Couldn't load this workout."}
        </p>
        <Link to="/dashboard" className="mt-4 inline-block text-emerald-600 underline">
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
        <div className="flex items-baseline justify-between">
          <h1 className="text-2xl font-bold">
            {workout.is_active ? "Workout in progress" : "Workout"}
          </h1>
          <p className="text-sm text-slate-500">
            {workout.is_active
              ? `Started ${formatTime(workout.started_at)}`
              : formatDay(workout.date)}
          </p>
        </div>
        {!workout.is_active && (
          <p className="mt-2 text-sm text-slate-600" aria-label="Workout summary">
            {workout.duration_seconds !== null &&
              `${formatDuration(workout.duration_seconds)} · `}
            {plural(workout.sets.length, "set")} · {formatVolume(workout.sets)}
          </p>
        )}
        {!workout.is_active && workout.notes && (
          <p className="mt-2 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700 italic">
            {workout.notes}
          </p>
        )}
      </header>

      {!workout.is_active && records.data && <NewRecords records={records.data} />}
      {!workout.is_active && records.isError && !records.data && (
        <p className="mt-4 text-sm text-slate-500">
          Couldn't load the records from this workout.
        </p>
      )}

      {blocks.length === 0 ? (
        <p className="mt-8 text-center text-slate-500">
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

      {picking && (
        <ExercisePicker onPick={handlePick} onClose={() => setPicking(false)} />
      )}
    </>
  );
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
      <h2 className="font-semibold">{block.name}</h2>
      {block.sets.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">No sets yet.</p>
      ) : (
        <ol className="mt-2 text-sm">
          {block.sets.map((set, index) => (
            <SetRow
              key={set.id}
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
