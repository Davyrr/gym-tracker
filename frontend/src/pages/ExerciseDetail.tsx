import { Link, useParams } from "react-router";

import { ApiError } from "@/api/client";
import { useExercise, useExerciseProgress, useExerciseRecords } from "@/api/hooks";
import type { Exercise, ExerciseRecord, ProgressPoint } from "@/api/types";
import { ProgressChart } from "@/components/ProgressChart";
import { Block, Skeleton } from "@/components/Skeleton";
import { formatDate, formatKg } from "@/lib/format";
import { formatRecordValue, recordLabels } from "@/lib/records";

export function ExerciseDetail() {
  const id = Number(useParams().id);
  const { data: exercise, isPending, error } = useExercise(id);

  if (isPending) {
    return (
      <Skeleton>
        <Block className="mt-7 h-10 w-48" />
        <ProgressBlocks />
      </Skeleton>
    );
  }
  if (!exercise) {
    const notFound = error instanceof ApiError && error.status === 404;
    return (
      <div className="py-12 text-center">
        <p className="text-muted">
          {notFound ? "Exercise not found." : "Couldn't load this exercise."}
        </p>
        <Link to="/exercises" className="text-accent mt-4 inline-block underline">
          Back to exercises
        </Link>
      </div>
    );
  }
  return <ExerciseScreen exercise={exercise} />;
}

/** Where the all-time bests and the chart will be. */
function ProgressBlocks() {
  return (
    <>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Block className="h-28" />
        <Block className="h-28" />
      </div>
      <Block className="mt-4 h-96" />
    </>
  );
}

function ExerciseScreen({ exercise }: { exercise: Exercise }) {
  const progress = useExerciseProgress(exercise.id);
  const records = useExerciseRecords(exercise.id);

  return (
    <>
      <Link to="/exercises" className="text-accent text-sm hover:underline">
        All exercises
      </Link>
      <h1 className="mt-2">{exercise.name}</h1>
      <p className="text-muted mt-1 text-sm">
        {exercise.muscle_group_label} · {exercise.equipment_label}
      </p>

      {progress.isPending || records.isPending ? (
        <Skeleton>
          <ProgressBlocks />
        </Skeleton>
      ) : !progress.data || !records.data ? (
        <p role="alert" className="text-danger mt-6 text-sm">
          Couldn't load your progress.
        </p>
      ) : records.data.length === 0 ? (
        <p className="text-muted mt-6">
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
          className="card hover:border-accent block p-4"
        >
          <p className="text-muted text-sm">{recordLabels[record.kind]}</p>
          <p className="number mt-1 text-4xl">
            {formatRecordValue(record.kind, record.value)}
          </p>
          <p className="text-muted mt-1 text-sm">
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
      <h2 id="progress-heading">Estimated 1RM over time</h2>
      <p className="text-muted mt-1 text-sm">
        The most you could probably lift once, in kg, based on your best set of each
        workout.
      </p>

      {points.length === 0 ? (
        <p className="text-muted mt-4 text-sm">
          Nothing to show yet. This needs a finished workout with added weight.
        </p>
      ) : (
        <>
          {points.length === 1 ? (
            <p className="text-muted mt-4 text-sm">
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
        <tr className="border-line text-muted border-b text-left">
          <th className="py-2 font-normal">Workout</th>
          <th className="py-2 font-normal">Best set</th>
          <th className="py-2 text-right font-normal">Estimated 1RM</th>
        </tr>
      </thead>
      <tbody className="divide-line divide-y">
        {[...points].reverse().map((point) => (
          <tr key={point.workout_id}>
            <td className="py-2">
              <Link
                to={`/workouts/${point.workout_id}`}
                className="text-accent hover:underline"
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
