import { Link } from "react-router";

import { useMe, useWorkouts } from "@/api/hooks";
import { Spinner } from "@/components/Spinner";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
});

export function Dashboard() {
  const { data: user } = useMe();
  const { data: workouts, isPending, isError } = useWorkouts();

  return (
    <>
      <h1 className="text-2xl font-bold">Hey {user?.username} 👋</h1>

      <section className="card mt-6 p-6">
        <h2 className="font-semibold">Recent workouts</h2>
        {isPending ? (
          <Spinner />
        ) : isError ? (
          <p className="mt-2 text-sm text-red-600">Couldn't load your workouts.</p>
        ) : workouts.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            No workouts yet. Workout logging arrives in week 2. For now, browse the{" "}
            <Link to="/exercises" className="text-emerald-600 underline">
              exercise library
            </Link>
            .
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {workouts.slice(0, 5).map((workout) => (
              <li key={workout.id} className="flex justify-between py-2 text-sm">
                <span>{dateFormat.format(new Date(workout.date))}</span>
                <span className="text-slate-500">
                  {workout.set_count} sets · {Math.round(Number(workout.total_volume))} kg
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
