import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { api } from "../api/client";
import { useDemoMode } from "../context/DemoModeContext";
import UsageAreaChart from "./charts/UsageAreaChart";

type Summary = {
  by_type: Record<string, number>;
  last_7_days: { date: string; total: number }[];
};

export default function MetricsBlock() {
  const { demoMode } = useDemoMode();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    if (demoMode) {
      api
        .demoMetrics()
        .then(setSummary)
        .catch((err) => {
          const msg = err instanceof Error ? err.message : "Could not load demo metrics";
          setError(msg);
        });
    } else {
      api
        .metricsSummary()
        .then(setSummary)
        .catch((err) => {
          const msg = err instanceof Error ? err.message : "Could not load metrics";
          setError(msg);
        });
    }
  }, [demoMode]);

  if (error) {
    const isNetworkError = error === "Failed to fetch" || error.includes("fetch");
    return (
      <div className="rounded-2xl bg-[var(--bg-surface)] backdrop-blur-sm border border-[var(--border-subtle)] shadow-sm p-6">
        <h2 className="text-base font-medium text-[var(--text-primary)] mb-2">Usage metrics</h2>
        <p className="text-sm text-red-300">
          Metrics unavailable: {error}
        </p>
        {isNetworkError && (
          <p className="text-xs text-[var(--text-muted)] mt-2">
            Start the backend first: <code className="bg-white/5 px-1 rounded text-[var(--text-secondary)]">cd backend; uvicorn app.main:app --reload --host 0.0.0.0 --port 8000</code>.
            Or run <code className="bg-white/5 px-1 rounded text-[var(--text-secondary)]">.\run.ps1</code> from the repo root. Verify with <code className="bg-white/5 px-1 rounded text-[var(--text-secondary)]">curl http://localhost:8000/health</code>.
          </p>
        )}
      </div>
    );
  }
  if (!summary) return <p className="text-sm text-[var(--text-muted)]">Loading metrics…</p>;

  const counts = summary.by_type;

  const items = [
    { label: "Page views", value: counts.page_view ?? 0 },
    { label: "Logins", value: counts.login ?? 0 },
    { label: "Logouts", value: counts.logout ?? 0 },
    { label: "Document uploads", value: counts.upload_doc ?? 0 },
    { label: "Doc autofills", value: counts.doc_autofill ?? 0 },
    { label: "Drone analyses", value: counts.run_analysis ?? 0 },
    { label: "Chat messages", value: counts.chat_message ?? 0 },
  ];

  const days = summary.last_7_days;
  const hasActivity = days.some((d) => d.total > 0);
  const chartData = days.map((d) => ({ date: d.date, total: d.total }));

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="rounded-2xl bg-[var(--bg-surface)] backdrop-blur-sm border border-[var(--border-subtle)] shadow-sm p-6 space-y-4 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-medium text-[var(--text-primary)]">Usage metrics</h2>
        {demoMode && (
          <span className="text-xs text-[var(--text-muted)]">(sample data for demo)</span>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
        {items.map(({ label, value }) => (
          <motion.div
            key={label}
            className="text-center p-3 rounded border border-[var(--border-subtle)] bg-white/5"
            whileHover={{ y: -2 }}
            transition={{ type: "tween", duration: 0.15 }}
          >
            <div className="text-2xl font-medium text-[var(--text-primary)]">{value}</div>
            <div className="text-xs text-[var(--text-muted)] mt-1">{label}</div>
          </motion.div>
        ))}
      </div>
      <div className="mt-4">
        <p className="text-xs text-[var(--text-muted)] mb-2">Events in the last 7 days</p>
        {hasActivity ? (
          <div className="border border-[var(--border-subtle)] rounded-lg p-3">
            <UsageAreaChart data={chartData} height={180} />
          </div>
        ) : (
          <div className="border border-dashed border-[var(--border-subtle)] rounded-lg p-3 text-xs text-[var(--text-muted)]">
            No activity yet. Metrics will appear as users interact with the
            system.
          </div>
        )}
      </div>
    </motion.section>
  );
}
