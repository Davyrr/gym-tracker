import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";

import { useLogout, useMe } from "@/api/hooks";
import { useTheme } from "@/hooks/useTheme";

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? "font-medium text-accent" : "text-muted hover:text-ink";

export function Layout() {
  const { data: user } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const handleLogout = () => {
    logout.mutate(undefined, { onSuccess: () => void navigate("/") });
  };

  return (
    <>
      <nav className="border-line bg-surface border-b">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-3">
          <Link
            to="/"
            aria-label="Gym Tracker home"
            className="font-display flex shrink-0 items-center gap-2 text-xl font-semibold"
          >
            <Logo />
            <span className="hidden sm:inline">Gym Tracker</span>
          </Link>
          <div className="flex items-center gap-3 text-sm sm:gap-5">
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
                  className="text-muted hover:text-ink"
                >
                  <LogOutIcon />
                  <span className="sr-only sm:not-sr-only">Log out</span>
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className={navLinkClass}>
                  Log in
                </NavLink>
                <Link
                  to="/signup"
                  className="bg-accent text-on-accent hover:bg-accent-hover rounded-lg px-3 py-1.5 font-semibold"
                >
                  Sign up
                </Link>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-4 py-8">
        {/* The key restarts the fade for every new page. */}
        <div key={pathname} className="page">
          <Outlet />
        </div>
      </main>
    </>
  );
}

function ThemeToggle() {
  const [theme, toggle] = useTheme();
  const label = `Switch to ${theme === "dark" ? "light" : "dark"} theme`;
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="text-muted hover:text-ink"
    >
      <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
      </svg>
    </button>
  );
}

/** Only on phones, where the words don't fit. */
function LogOutIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 sm:hidden" aria-hidden="true">
      <path
        d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** The barbell from the favicon. */
function Logo() {
  return (
    <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
      <rect width="32" height="32" rx="7" className="fill-accent" />
      <g className="fill-on-accent">
        <rect x="5" y="11" width="4" height="10" rx="1.5" />
        <rect x="23" y="11" width="4" height="10" rx="1.5" />
        <rect x="9" y="14.5" width="14" height="3" rx="1.5" />
        <rect x="2.5" y="13.5" width="2.5" height="5" rx="1" />
        <rect x="27" y="13.5" width="2.5" height="5" rx="1" />
      </g>
    </svg>
  );
}
