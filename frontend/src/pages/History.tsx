import { Link } from "react-router";

import { useWorkouts } from "@/api/hooks";
import type { WorkoutSummary } from "@/api/types";
import { ListSkeleton } from "@/components/Skeleton";
import { formatDay, formatDuration, plural } from "@/lib/format";

export function History() {
  const { data: workouts, isPending } = useWorkouts();
  const finished = workouts?.filter((w) => w.finished_at !== null) ?? [];

  return (
    <>
      <h1>History</h1>
      {isPending ? (
        <ListSkeleton rows={6} className="mt-3 h-20" />
      ) : !workouts ? (
        <p className="text-danger mt-6 text-sm">Couldn't load your workouts.</p>
      ) : finished.length === 0 ? (
        <p className="text-muted mt-6">
          No finished workouts yet. They'll show up here once you finish one.
        </p>
      ) : (
        <>
          <p className="text-muted mt-1 text-sm">{plural(finished.length, "workout")}</p>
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
    plural(workout.set_count, "set"),
  ].filter(Boolean);

  return (
    <Link to={`/workouts/${workout.id}`} className="card hover:border-accent block p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-display text-xl font-semibold">
          {formatDay(workout.date)}
        </span>
        <span className="text-muted text-sm">{details.join(" · ")}</span>
      </div>
      {workout.exercise_names.length > 0 && (
        <p className="text-muted mt-1 text-sm">{workout.exercise_names.join(", ")}</p>
      )}
      {workout.notes && (
        <p className="text-muted mt-1 truncate text-sm italic">{workout.notes}</p>
      )}
    </Link>
  );
}
