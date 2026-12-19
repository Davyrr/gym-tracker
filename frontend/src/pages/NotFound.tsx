import { Link } from "react-router";

export function NotFound() {
  return (
    <div className="py-12 text-center">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <Link to="/" className="mt-4 inline-block text-emerald-600 underline">
        Go home
      </Link>
    </div>
  );
}
