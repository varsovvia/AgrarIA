import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../types/auth";
import { trackMetric } from "../api/client";

const CREDENTIALS: Record<string, { password: string; role: Role }> = {
  admin: { password: "admin123", role: "ADMIN" },
  farmer: { password: "farmer123", role: "FARMER" },
};

export default function Landing() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const entry = CREDENTIALS[username];
    if (!entry || entry.password !== password) {
      setError("Invalid username or password");
      setLoading(false);
      return;
    }
    login(username, entry.role);
    trackMetric("login", entry.role, username);
    if (entry.role === "ADMIN") navigate("/admin", { replace: true });
    else navigate("/farmer", { replace: true });
    setLoading(false);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-h-screen flex flex-col items-center justify-center bg-stone-50 px-4"
    >
      <div className="w-full max-w-sm space-y-8">
        <h1 className="text-2xl font-medium text-stone-800 text-center">AgrarIA</h1>
        <p className="text-stone-600 text-center text-sm">Sign in to continue</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="username" className="block text-sm font-medium text-stone-700 mb-1">
              Username
            </label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded border border-stone-300 px-3 py-2 text-stone-800"
              required
            />
          </div>
          <div>
            <label htmlFor="password" className="block text-sm font-medium text-stone-700 mb-1">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded border border-stone-300 px-3 py-2 text-stone-800"
              required
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded bg-stone-800 text-white py-2 text-sm font-medium disabled:opacity-60"
          >
            Sign in
          </button>
        </form>
        <p className="text-xs text-stone-500 text-center">
          Demo: admin / admin123 or farmer / farmer123
        </p>
      </div>
    </motion.div>
  );
}
