import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import type { Role } from "../types/auth";
import { trackMetric } from "../api/client";
import { loginVideoSrc } from "../utils/loginVideo";

const CREDENTIALS: Record<string, { password: string; role: Role }> = {
  admin: { password: "admin123", role: "ADMIN" },
  farmer: { password: "farmer123", role: "FARMER" },
};

const BULLETS = [
  "Incident classification & triage",
  "Regional risk aggregation",
  "Emerging pattern detection",
];

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const showVideo = loginVideoSrc && !videoFailed;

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
    else navigate("/farmer/report", { replace: true });
    setLoading(false);
  }

  return (
    <div className="login-page fixed inset-0 flex flex-col overflow-hidden">
      {/* Background: video or gradient */}
      <div className="absolute inset-0 z-0">
        {showVideo ? (
          <video
            autoPlay
            loop
            muted
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
            src={loginVideoSrc}
            onError={() => setVideoFailed(true)}
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-100 to-slate-200" />
        )}
      </div>
      {/* Video overlay: stronger gradient left (dark) to right (lighter) for text contrast */}
      <div
        className="absolute inset-0 z-[1] bg-gradient-to-r from-black/70 via-black/45 to-black/25 pointer-events-none"
        aria-hidden
      />

      {/* Top navigation */}
      <nav className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-6 py-4 md:px-8 md:py-5 bg-black/5 backdrop-blur-sm">
        <span className="text-lg font-medium text-white tracking-tight">AgrarIA</span>
        <div className="flex items-center gap-6 text-sm text-white/90">
          <a href="#" className="hover:text-white hover:underline underline-offset-2 transition-opacity">
            About
          </a>
          <a href="#" className="hover:text-white hover:underline underline-offset-2 transition-opacity">
            Contact
          </a>
          <a href="#" className="hover:text-white hover:underline underline-offset-2 transition-opacity">
            Documentation
          </a>
        </div>
      </nav>

      {/* Main content: split layout */}
      <div className="relative z-10 flex-1 flex flex-col md:flex-row items-center justify-center gap-8 md:gap-0 px-6 py-20 md:py-24 md:px-12 lg:px-16">
        {/* Left: hero text (hidden on mobile) */}
        <div className="hidden md:flex md:flex-1 flex-col justify-center max-w-md lg:max-w-lg">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
            className="space-y-4"
          >
            <h1 className="text-3xl lg:text-4xl font-semibold text-white tracking-tight">
              AgrarIA
            </h1>
            <p className="text-base text-white/90 leading-relaxed">
              AI-powered Early Warning & Incident Orchestration for Agricultural Resilience
            </p>
            <ul className="space-y-2 pt-2">
              {BULLETS.map((item, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-white/95">
                  <span className="text-white/70 mt-0.5">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>

        {/* Right: login card */}
        <div className="flex flex-1 md:flex-initial md:min-w-[380px] justify-center md:justify-end lg:pr-8">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="w-full max-w-md rounded-xl bg-black/40 backdrop-blur-md border border-white/50 p-8 space-y-6"
          >
            <div>
              <p className="text-xs font-medium text-white/60 uppercase tracking-wider mb-2">
                Secure Access Portal
              </p>
              <h2 className="text-xl font-semibold text-white">Sign in</h2>
              <p className="text-sm text-white/75 mt-1">Enter your credentials to continue</p>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="username" className="block text-sm font-medium text-white/90 mb-1">
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded border border-white/40 bg-white/10 px-3 py-2 text-white placeholder-white/40 focus:border-white/60 focus:outline-none"
                  placeholder="username"
                  required
                />
              </div>
              <div>
                <label htmlFor="password" className="block text-sm font-medium text-white/90 mb-1">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded border border-white/40 bg-white/10 px-3 py-2 text-white placeholder-white/40 focus:border-white/60 focus:outline-none"
                  placeholder="••••••••"
                  required
                />
              </div>
              {error && <p className="text-sm text-red-300">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded border border-white/50 bg-white/15 hover:bg-white/25 text-white py-2.5 text-sm font-medium disabled:opacity-60 transition-colors"
              >
                Sign in
              </button>
            </form>
            <p className="text-xs text-white/50">
              This is a demo environment.
            </p>
            <div className="inline-block rounded-md border border-white/30 bg-white/5 px-3 py-1.5">
              <p className="text-xs text-white/70 font-medium">
                Demo: admin / admin123 or farmer / farmer123
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Footer */}
      <footer className="absolute bottom-0 left-0 right-0 z-10 px-6 py-4 md:px-8 text-center md:text-left">
        <p className="text-xs text-white/80">
          © 2026 AgrarIA – Demo Environment
        </p>
        <p className="text-xs text-white/60 mt-0.5">
          Built for NGO & Cooperative Field Operations
        </p>
      </footer>
    </div>
  );
}
