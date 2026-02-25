import { useNavigate, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { trackMetric } from "../api/client";

const navLinkClass =
  "text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-200 underline-offset-4";
const navLinkActiveClass = "font-medium text-[var(--accent-primary)]";

export default function AppHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    if (user) {
      trackMetric("logout", user.role, user.username);
    }
    logout();
    navigate("/login", { replace: true });
  }

  if (!user) return null;

  return (
    <header className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] backdrop-blur-sm px-6 py-4 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <h1 className="text-lg font-medium text-[var(--text-primary)]">AgrarIA</h1>
        <nav className="flex items-center gap-4">
          {user.role === "FARMER" && (
            <>
              <NavLink
                to="/farmer/report"
                className={({ isActive }) =>
                  `${navLinkClass} ${isActive ? navLinkActiveClass : ""}`
                }
              >
                Farmer
              </NavLink>
              <NavLink
                to="/assistant"
                className={({ isActive }) =>
                  `${navLinkClass} ${isActive ? navLinkActiveClass : ""}`
                }
              >
                Assistant
              </NavLink>
            </>
          )}
          {user.role === "ADMIN" && (
            <>
              <NavLink
                to="/admin"
                end
                className={({ isActive }) =>
                  `${navLinkClass} ${isActive ? navLinkActiveClass : ""}`
                }
              >
                Admin
              </NavLink>
              <NavLink
                to="/admin/summary"
                className={({ isActive }) =>
                  `${navLinkClass} ${isActive ? navLinkActiveClass : ""}`
                }
              >
                Summary
              </NavLink>
              <NavLink
                to="/admin/incidents"
                className={({ isActive }) =>
                  `${navLinkClass} ${isActive ? navLinkActiveClass : ""}`
                }
              >
                Incidents
              </NavLink>
              <NavLink
                to="/assistant"
                className={({ isActive }) =>
                  `${navLinkClass} ${isActive ? navLinkActiveClass : ""}`
                }
              >
                Assistant
              </NavLink>
            </>
          )}
        </nav>
      </div>
      <div className="flex items-center gap-4">
        <span className="text-sm text-[var(--text-secondary)]">{user.username}</span>
        <span className="text-xs px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-white/5 text-[var(--text-muted)]">
          {user.role}
        </span>
        <button
          type="button"
          onClick={handleLogout}
          className="text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors duration-200"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
