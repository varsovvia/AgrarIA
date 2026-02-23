import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { api } from "../api/client";
import { useDemoMode } from "../context/DemoModeContext";

type Summary = {
  by_type: {
    page_view: number;
    login: number;
    logout: number;
    upload_doc: number;
    run_analysis: number;
    chat_message: number;
    doc_autofill: number;
  };
  last_7_days: {
    date: string;
    total: number;
    page_view: number;
    login: number;
    logout: number;
    upload_doc: number;
    run_analysis: number;
    chat_message: number;
    doc_autofill: number;
  }[];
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
      <div className="rounded-lg border border-stone-200 bg-white p-6 hover:shadow-md transition-shadow">
        <h2 className="text-base font-medium text-stone-800 mb-2">Usage metrics</h2>
        <p className="text-sm text-red-600">
          Metrics unavailable: {error}
        </p>
        {isNetworkError && (
          <p className="text-xs text-stone-500 mt-2">
            Make sure the backend is running. If it runs on port 8001, set{" "}
            <code className="bg-stone-100 px-1">VITE_API_URL=http://localhost:8001</code> in{" "}
            <code className="bg-stone-100 px-1">frontend/.env</code> and restart the frontend.
          </p>
        )}
      </div>
    );
  }
  if (!summary) return <p className="text-sm text-stone-500">Loading metrics…</p>;

  const counts = summary.by_type;

  const items = [
    { label: "Page views", value: counts.page_view },
    { label: "Logins", value: counts.login },
    { label: "Logouts", value: counts.logout },
    { label: "Document uploads", value: counts.upload_doc },
    { label: "Doc autofills", value: counts.doc_autofill ?? 0 },
    { label: "Drone analyses", value: counts.run_analysis },
    { label: "Chat messages", value: counts.chat_message },
  ];

  const days = summary.last_7_days;
  const maxTotal = days.reduce((m, d) => (d.total > m ? d.total : m), 0);
  const hasActivity = maxTotal > 0;

  const points = hasActivity
    ? days.map((d, idx) => {
        const x = (idx / Math.max(days.length - 1, 1)) * 100;
        const y = 40 - (d.total / maxTotal) * 35;
        return { x, y };
      })
    : [];

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="rounded-lg border border-stone-200 bg-white p-6 space-y-4 hover:shadow-md transition-shadow"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-base font-medium text-stone-800">Usage metrics</h2>
        {demoMode && (
          <span className="text-xs text-stone-500">(sample data for demo)</span>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
        {items.map(({ label, value }) => (
          <motion.div
            key={label}
            className="text-center p-3 rounded bg-stone-50"
            whileHover={{ scale: 1.02 }}
            transition={{ type: "tween", duration: 0.15 }}
          >
            <div className="text-2xl font-medium text-stone-800">{value}</div>
            <div className="text-xs text-stone-600 mt-1">{label}</div>
          </motion.div>
        ))}
      </div>
      <div className="mt-4">
        <p className="text-xs text-stone-600 mb-2">Events in the last 7 days</p>
        {hasActivity ? (
          <div className="border border-stone-200 rounded p-3">
            <svg viewBox="0 0 100 40" className="w-full h-24 text-stone-700">
              {/* X axis */}
              <line
                x1="0"
                y1="40"
                x2="100"
                y2="40"
                stroke="currentColor"
                strokeWidth="0.5"
                opacity="0.3"
              />
              {/* Line */}
              <polyline
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                points={polylinePoints}
              />
              {/* Points */}
              {points.map((p, idx) => (
                <circle
                  key={idx}
                  cx={p.x}
                  cy={p.y}
                  r="1.2"
                  fill="currentColor"
                />
              ))}
            </svg>
            <div className="flex justify-between text-[10px] text-stone-500 mt-1">
              {days.map((d) => (
                <span key={d.date}>
                  {new Date(d.date).toLocaleDateString(undefined, {
                    weekday: "short",
                  })}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="border border-dashed border-stone-200 rounded p-3 text-xs text-stone-500">
            No activity yet. Metrics will appear as users interact with the
            system.
          </div>
        )}
      </div>
    </motion.section>
  );
}
