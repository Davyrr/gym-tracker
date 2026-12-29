import { Link } from "react-router";

export function NotFound() {
  return (
    <div className="py-12 text-center">
      <h1>Page not found</h1>
      <Link to="/" className="text-accent mt-4 inline-block underline">
        Go home
      </Link>
    </div>
  );
}
