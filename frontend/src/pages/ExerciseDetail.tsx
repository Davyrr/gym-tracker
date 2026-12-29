import { Link, useParams } from "react-router";

import { ApiError } from "@/api/client";
import { useExercise, useExerciseProgress, useExerciseRecords } from "@/api/hooks";
import type { Exercise, ExerciseRecord, ProgressPoint } from "@/api/types";
import { ProgressChart } from "@/components/ProgressChart";
import { Spinner } from "@/components/Spinner";
import { formatDate, formatKg } from "@/lib/format";
import { formatRecordValue, recordLabels } from "@/lib/records";

export function ExerciseDetail() {
  const id = Number(useParams().id);
  const { data: exercise, isPending, error } = useExercise(id);

  if (isPending) return <Spinner />;
  if (!exercise) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="py-12 text-center">
        <p className="text-slate-600">
          {notFound ? "Exercise not found." : "Couldn't load this exercise."}
        </p>
        <Link to="/exercises" className="mt-4 inline-block text-emerald-600 underline">
          Back to exercises
        </Link>
      </div>
    );
  }
  return <ExerciseScreen exercise={exercise} />;
}

function ExerciseScreen({ exercise }: { exercise: Exercise }) {
  const progress = useExerciseProgress(exercise.id);
  const records = useExerciseRecords(exercise.id);

  return (
    <>
      <Link to="/exercises" className="text-sm text-emerald-600 hover:underline">
        All exercises
      </Link>
      <h1 className="mt-2 text-2xl font-bold">{exercise.name}</h1>
      <p className="mt-1 text-sm text-slate-500">
        {exercise.muscle_group_label} · {exercise.equipment_label}
      </p>

      {progress.isPending || records.isPending ? (
        <Spinner />
      ) : !progress.data || !records.data ? (
        <p role="alert" className="mt-6 text-sm text-red-600">
          Couldn't load your progress.
        </p>
      ) : records.data.length === 0 ? (
        <p className="mt-6 text-slate-500">
          You haven't logged this exercise yet. Your progress will show up here once you
          do.
        </p>
      ) : (
        <>
          <Bests records={records.data} />
          <Progress points={progress.data} />
        </>
      )}
    </>
  );
}

/** All-time bests, each linking to the workout it's from. */
function Bests({ records }: { records: ExerciseRecord[] }) {
  return (
    <section
      aria-label="All-time bests"
      className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3"
    >
      {records.map((record) => (
        <Link
          key={record.kind}
          to={`/workouts/${record.workout_id}`}
          className="card block p-4 hover:border-emerald-300"
        >
          <p className="text-sm text-slate-500">{recordLabels[record.kind]}</p>
          <p className="mt-1 text-2xl font-semibold">
            {formatRecordValue(record.kind, record.value)}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {record.kind === "estimated_1rm" &&
              `${formatKg(record.weight_kg)} kg × ${record.reps} · `}
            {formatDate(record.date)}
          </p>
        </Link>
      ))}
    </section>
  );
}

function Progress({ points }: { points: ProgressPoint[] }) {
  return (
    <section aria-labelledby="progress-heading" className="card mt-4 p-4">
      <h2 id="progress-heading" className="font-semibold">
        Estimated 1RM over time
      </h2>
      <p className="mt-1 text-sm text-slate-500">
        The most you could probably lift once, in kg, based on your best set of each
        workout.
      </p>

      {points.length === 0 ? (
        <p className="mt-4 text-sm text-slate-600">
          Nothing to show yet. This needs a finished workout with added weight.
        </p>
      ) : (
        <>
          {points.length === 1 ? (
            <p className="mt-4 text-sm text-slate-600">
              Do this exercise in one more workout to see a chart.
            </p>
          ) : (
            <div className="mt-4">
              <ProgressChart points={points} />
            </div>
          )}
          <PointsTable points={points} />
        </>
      )}
    </section>
  );
}

/** The same numbers as the chart, newest first. */
function PointsTable({ points }: { points: ProgressPoint[] }) {
  return (
    <table className="mt-4 w-full text-sm">
      <thead>
        <tr className="border-b border-slate-200 text-left text-slate-500">
          <th className="py-2 font-normal">Workout</th>
          <th className="py-2 font-normal">Best set</th>
          <th className="py-2 text-right font-normal">Estimated 1RM</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {[...points].reverse().map((point) => (
          <tr key={point.workout_id}>
            <td className="py-2">
              <Link
                to={`/workouts/${point.workout_id}`}
                className="text-emerald-700 hover:underline"
              >
                {formatDate(point.date)}
              </Link>
            </td>
            <td className="py-2">
              {formatKg(point.weight_kg)} kg × {point.reps}
            </td>
            <td className="py-2 text-right tabular-nums">
              {formatKg(point.estimated_1rm)} kg
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
