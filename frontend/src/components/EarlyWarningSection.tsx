import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { api } from "../api/client";
import ActiveAlertsBlock from "./ActiveAlertsBlock";
import IncidentsOverTimeChart from "./charts/IncidentsOverTimeChart";
import IncidentsByTypeChart from "./charts/IncidentsByTypeChart";

function communityRiskLevel(total: number, highRisk: number): string {
  if (total === 0) return "LOW";
  const ratio = highRisk / total;
  if (ratio >= 0.4) return "HIGH";
  if (ratio >= 0.2) return "MEDIUM";
  return "LOW";
}

type Summary = {
  total_incidents: number;
  high_risk_count: number;
  by_type: Record<string, number>;
  by_region: Record<string, number>;
  last_7_days_daily: { date: string; count: number }[];
  alerts: { region: string; problem_type: string; count: number; message: string }[];
};

export default function EarlyWarningSection() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setError("");
    api
      .adminSummary()
      .then(setSummary)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load early warning data");
      });
  }, []);

  const cardBase =
    "flex flex-col border-l-4 p-4 sm:p-5 rounded-2xl bg-[var(--bg-surface)] backdrop-blur-sm border border-[var(--border-subtle)] shadow-sm";

  if (error) {
    return (
      <div className={`${cardBase} border-l-[var(--status-low)]`}>
        <h2 className="text-base font-medium text-[var(--text-primary)] mb-2">Early Warning Overview — Last 7 Days</h2>
        <p className="text-sm text-red-300">{error}</p>
      </div>
    );
  }
  if (!summary) {
    return (
      <div className={`${cardBase} border-l-[var(--status-low)]`}>
        <h2 className="text-base font-medium text-[var(--text-primary)] mb-2">Early Warning Overview — Last 7 Days</h2>
        <p className="text-sm text-[var(--text-muted)]">Loading…</p>
      </div>
    );
  }

  const riskLevel = communityRiskLevel(summary.total_incidents, summary.high_risk_count);

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <motion.div
          className={`${cardBase} border-l-[var(--accent-primary)]`}
          whileHover={{ y: -2 }}
          transition={{ duration: 0.15 }}
        >
          <span className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Total Incidents</span>
          <span className="text-2xl font-semibold text-[var(--text-primary)]">{summary.total_incidents}</span>
        </motion.div>
        <motion.div
          className={`${cardBase} border-l-[var(--status-medium)]`}
          whileHover={{ y: -2 }}
          transition={{ duration: 0.15 }}
        >
          <span className="text-xs uppercase tracking-wider text-[var(--text-muted)]">High Risk</span>
          <span className="text-2xl font-semibold text-[var(--text-primary)]">{summary.high_risk_count}</span>
        </motion.div>
        <motion.div
          className={`${cardBase} border-l-[var(--status-critical)]`}
          whileHover={{ y: -2 }}
          transition={{ duration: 0.15 }}
        >
          <span className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Active Alerts</span>
          <span className="text-2xl font-semibold text-[var(--text-primary)]">{summary.alerts.length}</span>
        </motion.div>
        <motion.div
          className={`${cardBase} border-l-[var(--accent-primary)]`}
          whileHover={{ y: -2 }}
          transition={{ duration: 0.15 }}
        >
          <span className="text-xs uppercase tracking-wider text-[var(--text-muted)]">Community Risk</span>
          <span className="text-2xl font-semibold text-[var(--text-primary)]">{riskLevel}</span>
        </motion.div>
      </motion.div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.05 }}
          className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6"
        >
          <h3 className="text-sm font-medium text-[var(--text-primary)] mb-3">Incidents over time</h3>
          <IncidentsOverTimeChart data={summary.last_7_days_daily} height={180} />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.1 }}
          className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-6"
        >
          <h3 className="text-sm font-medium text-[var(--text-primary)] mb-3">Incidents by type</h3>
          <IncidentsByTypeChart data={summary.by_type} height={180} />
        </motion.div>
      </div>
      <ActiveAlertsBlock alerts={summary.alerts} />
    </>
  );
}
