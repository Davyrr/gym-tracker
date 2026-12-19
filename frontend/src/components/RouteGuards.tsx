import { Navigate, Outlet, useLocation } from "react-router";

import { useMe } from "@/api/hooks";

import { Spinner } from "./Spinner";

/** Only for logged-in users; others are sent to /login and back afterwards. */
export function RequireAuth() {
  const { data: user, isPending } = useMe();
  const location = useLocation();

  if (isPending) return <Spinner />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

/** Only for logged-out users (login, sign-up). Once logged in, goes back to
 * the page that sent them here, or to the dashboard. */
export function RequireGuest() {
  const { data: user, isPending } = useMe();
  const location = useLocation();

  if (isPending) return <Spinner />;
  if (user) return <Navigate to={redirectTarget(location.state)} replace />;
  return <Outlet />;
}

function redirectTarget(state: unknown): string {
  if (typeof state === "object" && state !== null && "from" in state) {
    const from = (state as { from: unknown }).from;
    if (typeof from === "string" && from.startsWith("/")) return from;
  }
  return "/dashboard";
}
