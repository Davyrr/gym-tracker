import { Link, useNavigate } from "react-router";

import { useActiveWorkout, useMe, useStartWorkout, useWorkouts } from "@/api/hooks";
import { Spinner } from "@/components/Spinner";
import { formatDay, formatTime, plural } from "@/lib/format";

export function Dashboard() {
  const { data: user } = useMe();
  const { data: workouts, isPending } = useWorkouts();
  const finished = workouts?.filter((w) => w.finished_at !== null) ?? [];

  return (
    <>
      <h1>Welcome, {user?.username}</h1>

      <WorkoutAction />

      <section className="card mt-6 p-6">
        <h2>Recent workouts</h2>
        {isPending ? (
          <Spinner />
        ) : !workouts ? (
          <p className="text-danger mt-2 text-sm">Couldn't load your workouts.</p>
        ) : finished.length === 0 ? (
          <p className="text-muted mt-2 text-sm">
            No workouts yet. Browse the{" "}
            <Link to="/exercises" className="text-accent underline">
              exercise library
            </Link>
            .
          </p>
        ) : (
          <>
            <ul className="divide-line mt-3 divide-y">
              {finished.slice(0, 5).map((workout) => (
                <li key={workout.id}>
                  <Link
                    to={`/workouts/${workout.id}`}
                    className="hover:text-accent flex justify-between py-2 text-sm"
                  >
                    <span>{formatDay(workout.date)}</span>
                    <span className="text-muted">{plural(workout.set_count, "set")}</span>
                  </Link>
                </li>
              ))}
            </ul>
            {finished.length > 5 && (
              <Link
                to="/history"
                className="text-accent mt-2 inline-block text-sm underline"
              >
                See all {finished.length} workouts
              </Link>
            )}
          </>
        )}
      </section>
    </>
  );
}

/** "Start workout", or "Resume" if one is already in progress. */
function WorkoutAction() {
  const { data: active, isPending } = useActiveWorkout();
  const start = useStartWorkout();
  const navigate = useNavigate();

  if (isPending) return null;

  if (active) {
    return (
      <Link
        to={`/workouts/${active.id}`}
        className="bg-accent text-on-accent hover:bg-accent-hover mt-6 flex items-center justify-between rounded-xl p-5"
      >
        <span>
          <span className="font-display block text-2xl font-semibold">
            Resume workout
          </span>
          <span className="text-on-accent text-sm">
            Started {formatTime(active.started_at)} · {plural(active.sets.length, "set")}{" "}
            logged
          </span>
        </span>
        <span aria-hidden="true" className="text-2xl">
          →
        </span>
      </Link>
    );
  }

  return (
    <div className="mt-6">
      <button
        type="button"
        className="btn-primary font-display w-full py-4 text-2xl"
        disabled={start.isPending}
        onClick={() =>
          start.mutate(undefined, { onSuccess: (id) => void navigate(`/workouts/${id}`) })
        }
      >
        {start.isPending ? "Starting…" : "Start workout"}
      </button>
      {start.isError && (
        <p role="alert" className="text-danger mt-2 text-sm">
          Couldn't start a workout. Try again.
        </p>
      )}
    </div>
  );
}
