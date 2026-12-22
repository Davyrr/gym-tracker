import { Link, NavLink, Outlet, useNavigate } from "react-router";

import { useLogout, useMe } from "@/api/hooks";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? "font-medium text-emerald-600" : "hover:text-emerald-600";

export function Layout() {
  const { data: user } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout.mutate(undefined, { onSuccess: () => void navigate("/") });
  };

  return (
    <>
      <nav className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link
            to="/"
            aria-label="Gym Tracker home"
            className="shrink-0 text-lg font-bold text-emerald-600"
          >
            🏋️<span className="hidden sm:inline"> Gym Tracker</span>
          </Link>
          <div className="flex items-center gap-3 text-sm sm:gap-4">
            {user ? (
              <>
                <NavLink to="/dashboard" className={navLinkClass}>
                  Dashboard
                </NavLink>
                <NavLink to="/history" className={navLinkClass}>
                  History
                </NavLink>
                <NavLink to="/exercises" className={navLinkClass}>
                  Exercises
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={logout.isPending}
                  className="text-slate-500 hover:text-slate-800"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navLinkClass}>
                  Log in
                </NavLink>
                <Link
                  to="/signup"
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-700"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-4 py-8">
        <Outlet />
      </main>
    </>
  );
}
