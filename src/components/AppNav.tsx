import { NavLink, useNavigate } from "react-router-dom";
import { signOut } from "../lib/auth";
import { useAuth } from "../context/useAuth";
import { ThemeToggle } from "./ThemeToggle";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/jobs", label: "Find IT Jobs" },
  { to: "/analyse", label: "Analyse Job" },
  { to: "/cvs", label: "My CVs" },
  { to: "/applications", label: "Applications" },
  { to: "/analytics", label: "Analytics" },
  { to: "/career", label: "Career plan" },
  { to: "/interview-prep", label: "Interview Prep" },
  { to: "/profile", label: "Profile" },
  { to: "/settings", label: "Settings" },
];

export function AppNav() {
  const { user } = useAuth();
  const navigate = useNavigate();

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <NavLink to="/dashboard" className="text-lg font-bold tracking-tight text-primary">
          IT Career Launcher
        </NavLink>
        <nav aria-label="Main" className="hidden flex-wrap items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-primary text-white"
                    : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          {user && (
            <span className="hidden text-sm text-on-surface-variant sm:inline">{user.email}</span>
          )}
          <button
            onClick={handleSignOut}
            className="rounded-md border border-line px-3 py-1.5 text-sm font-medium text-on-surface hover:bg-surface-container"
          >
            Log out
          </button>
        </div>
      </div>
      <nav aria-label="Main (mobile)" className="flex flex-wrap gap-1 border-t border-line px-4 py-2 md:hidden">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `rounded-md px-2.5 py-1.5 text-xs font-medium ${
                isActive ? "bg-primary text-white" : "text-on-surface-variant"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
    </header>
  );
}
