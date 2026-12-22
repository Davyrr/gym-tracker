import { Link } from "react-router";

import { useWorkouts } from "@/api/hooks";
import type { WorkoutSummary } from "@/api/types";
import { Spinner } from "@/components/Spinner";
import { formatDay, formatDuration } from "@/lib/format";

export function History() {
  const { data: workouts, isPending, isError } = useWorkouts();
  const finished = workouts?.filter((w) => w.finished_at !== null) ?? [];

  return (
    <>
      <h1 className="text-2xl font-bold">History</h1>
      {isPending ? (
        <Spinner />
      ) : isError ? (
        <p className="mt-6 text-sm text-red-600">Couldn't load your workouts.</p>
      ) : finished.length === 0 ? (
        <p className="mt-6 text-slate-500">
          No finished workouts yet. They'll show up here once you finish one.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-slate-500">
            {finished.length} workout{finished.length === 1 ? "" : "s"}
          </p>
          <ul className="mt-4 space-y-3">
            {finished.map((workout) => (
              <li key={workout.id}>
                <WorkoutItem workout={workout} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function WorkoutItem({ workout }: { workout: WorkoutSummary }) {
  const details = [
    workout.duration_seconds !== null ? formatDuration(workout.duration_seconds) : null,
    `${workout.set_count} set${workout.set_count === 1 ? "" : "s"}`,
    `${Math.round(Number(workout.total_volume)).toLocaleString("en-US")} kg`,
  ].filter(Boolean);

  return (
    <Link
      to={`/workouts/${workout.id}`}
      className="card block p-4 hover:border-emerald-300"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{formatDay(workout.date)}</span>
        <span className="text-sm text-slate-500">{details.join(" · ")}</span>
      </div>
      {workout.exercise_names.length > 0 && (
        <p className="mt-1 text-sm text-slate-600">{workout.exercise_names.join(", ")}</p>
      )}
      {workout.notes && (
        <p className="mt-1 truncate text-sm text-slate-500 italic">{workout.notes}</p>
      )}
    </Link>
  );
}
