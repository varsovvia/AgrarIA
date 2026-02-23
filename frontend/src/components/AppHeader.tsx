import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { trackMetric } from "../api/client";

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
    <header className="border-b border-stone-200 bg-white px-6 py-4 flex items-center justify-between">
      <h1 className="text-lg font-medium text-stone-800">AgrarIA</h1>
      <div className="flex items-center gap-4">
        <span className="text-sm text-stone-600">{user.username}</span>
        <span className="text-xs px-2 py-0.5 rounded bg-stone-200 text-stone-700">
          {user.role}
        </span>
        <button
          type="button"
          onClick={handleLogout}
          className="text-sm text-stone-600 hover:text-stone-800"
        >
          Logout
        </button>
      </div>
    </header>
  );
}
