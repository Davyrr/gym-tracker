import { Link, useNavigate } from "react-router";

import { useActiveWorkout, useMe, useStartWorkout, useWorkouts } from "@/api/hooks";
import { Spinner } from "@/components/Spinner";
import { formatDay, formatTime, formatTotalKg, plural } from "@/lib/format";

export function Dashboard() {
  const { data: user } = useMe();
  const { data: workouts, isPending } = useWorkouts();
  const finished = workouts?.filter((w) => w.finished_at !== null) ?? [];

  return (
    <>
      <h1 className="text-2xl font-bold">Welcome, {user?.username}</h1>

      <WorkoutAction />

      <section className="card mt-6 p-6">
        <h2 className="font-semibold">Recent workouts</h2>
        {isPending ? (
          <Spinner />
        ) : !workouts ? (
          <p className="mt-2 text-sm text-red-600">Couldn't load your workouts.</p>
        ) : finished.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No workouts yet. Browse the{" "}
            <Link to="/exercises" className="text-emerald-600 underline">
              exercise library
            </Link>
            .
          </p>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-slate-100">
              {finished.slice(0, 5).map((workout) => (
                <li key={workout.id}>
                  <Link
                    to={`/workouts/${workout.id}`}
                    className="flex justify-between py-2 text-sm hover:text-emerald-700"
                  >
                    <span>{formatDay(workout.date)}</span>
                    <span className="text-slate-500">
                      {plural(workout.set_count, "set")} ·{" "}
                      {formatTotalKg(workout.total_volume)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {finished.length > 5 && (
              <Link
                to="/history"
                className="mt-2 inline-block text-sm text-emerald-600 underline"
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
        className="mt-6 flex items-center justify-between rounded-xl bg-emerald-600 p-5 text-white hover:bg-emerald-700"
      >
        <span>
          <span className="block text-lg font-semibold">Resume workout</span>
          <span className="text-sm text-emerald-100">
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
        className="btn-primary w-full py-4 text-lg"
        disabled={start.isPending}
        onClick={() =>
          start.mutate(undefined, { onSuccess: (id) => void navigate(`/workouts/${id}`) })
        }
      >
        {start.isPending ? "Starting…" : "Start workout"}
      </button>
      {start.isError && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          Couldn't start a workout. Try again.
        </p>
      )}
    </div>
  );
}
