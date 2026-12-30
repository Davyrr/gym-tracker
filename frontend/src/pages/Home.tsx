import { Link, Navigate } from "react-router";

import { useMe } from "@/api/hooks";
import { BodyFigure } from "@/components/BodyFigure";
import { Spinner } from "@/components/Spinner";
import type { MuscleLevels } from "@/lib/muscles";

// What the body map looks like after a few workouts.
const EXAMPLE: MuscleLevels = {
  chest: 3,
  triceps: 2,
  shoulders: 1,
  back: 3,
  biceps: 1,
  quads: 2,
  hamstrings: 1,
};

export function Home() {
  const { data: user, isPending } = useMe();

  if (isPending) return <Spinner />;
  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <section className="py-12 text-center">
      <h1 className="text-5xl sm:text-6xl">Lift smarter, not just heavier.</h1>
      <p className="text-muted mx-auto mt-4 max-w-xl text-lg">
        Track your training in one place: every exercise, every set, every session.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link to="/signup" className="btn-primary px-5 py-2.5">
          Get started
        </Link>
        <Link to="/login" className="btn-secondary px-5 py-2.5">
          Log in
        </Link>
      </div>
      <BodyFigure levels={EXAMPLE} className="mt-14 h-96" />
    </section>
  );
}
