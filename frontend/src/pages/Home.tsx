import { Link, Navigate } from "react-router";

import { useMe } from "@/api/hooks";
import { Spinner } from "@/components/Spinner";

export function Home() {
  const { data: user, isPending } = useMe();

  if (isPending) return <Spinner />;
  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <section className="py-12 text-center">
      <h1 className="text-4xl font-bold tracking-tight">
        Lift smarter, not just heavier.
      </h1>
      <p className="mx-auto mt-4 max-w-xl text-lg text-slate-600">
        Log your workouts in seconds and get a suggestion for your next session, based on
        what you actually lifted.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link to="/signup" className="btn-primary px-5 py-2.5">
          Get started
        </Link>
        <Link to="/login" className="btn-secondary px-5 py-2.5">
          Log in
        </Link>
      </div>
    </section>
  );
}
