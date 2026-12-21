import { useState } from "react";
import { Link, useParams } from "react-router";

import { ApiError } from "@/api/client";
import { useWorkout } from "@/api/hooks";
import type { Exercise, WorkoutDetail } from "@/api/types";
import { ExercisePicker } from "@/components/ExercisePicker";
import { SetEntry } from "@/components/SetEntry";
import { Spinner } from "@/components/Spinner";
import { buildExerciseBlocks, type ExerciseBlock } from "@/lib/exerciseBlocks";
import { formatKg, formatTime } from "@/lib/format";

export function WorkoutLog() {
  const id = Number(useParams().id);
  const { data: workout, isPending, error } = useWorkout(id);

  if (isPending) return <Spinner />;
  if (error) {
    const notFound = error instanceof ApiError && error.status === 404;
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
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">
          {workout.is_active ? "Workout in progress" : "Workout"}
        </h1>
        <p className="text-sm text-slate-500">Started {formatTime(workout.started_at)}</p>
      </header>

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
              workoutId={workout.id}
              canLog={workout.is_active}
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

      {picking && (
        <ExercisePicker onPick={handlePick} onClose={() => setPicking(false)} />
      )}
    </>
  );
}

interface ExerciseCardProps {
  block: ExerciseBlock;
  workoutId: number;
  canLog: boolean;
}

function ExerciseCard({ block, workoutId, canLog }: ExerciseCardProps) {
  return (
    <section className="card p-4" aria-label={block.name}>
      <h2 className="font-semibold">{block.name}</h2>
      {block.sets.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">No sets yet.</p>
      ) : (
        <ol className="mt-2 space-y-1 text-sm">
          {block.sets.map((set, index) => (
            <li
              key={set.id}
              className={`flex gap-3 ${set.id < 0 ? "text-slate-400" : ""}`}
              aria-busy={set.id < 0}
            >
              <span className="w-5 text-slate-400">{index + 1}</span>
              <span>
                {formatKg(set.weight_kg)} kg × {set.reps}
                {set.rpe && <span className="text-slate-500"> @ {Number(set.rpe)}</span>}
              </span>
            </li>
          ))}
        </ol>
      )}
      {canLog && (
        <SetEntry
          workoutId={workoutId}
          exerciseId={block.exerciseId}
          exerciseName={block.name}
          sets={block.sets}
        />
      )}
    </section>
  );
}
