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
            className="flex shrink-0 items-center gap-2 text-lg font-bold text-emerald-600"
          >
            <Logo />
            <span className="hidden sm:inline">Gym Tracker</span>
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

/** The barbell from the favicon. */
function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-emerald-600" />
      <g fill="#fff">
        <rect x="5" y="11" width="4" height="10" rx="1.5" />
        <rect x="23" y="11" width="4" height="10" rx="1.5" />
        <rect x="9" y="14.5" width="14" height="3" rx="1.5" />
        <rect x="2.5" y="13.5" width="2.5" height="5" rx="1" />
        <rect x="27" y="13.5" width="2.5" height="5" rx="1" />
      </g>
    </svg>
  );
}
