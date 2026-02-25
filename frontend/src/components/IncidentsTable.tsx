import { useState, useEffect } from "react";
import { api } from "../api/client";

type Incident = {
  id: string;
  farmer_id: string;
  region: string;
  problem_type: string;
  severity: string;
  status: string;
  created_at: string;
};

export default function IncidentsTable() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setError("");
    setLoading(true);
    api
      .incidentsAdmin({ last_days: 7, limit: 50 })
      .then(setIncidents)
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Could not load incidents");
      })
      .finally(() => setLoading(false));
  }, []);

  const containerClass =
    "rounded-2xl bg-[var(--bg-surface)] backdrop-blur-sm border border-[var(--border-subtle)] shadow-sm p-6 overflow-x-auto hover:shadow-md hover:-translate-y-0.5 transition-all duration-150";

  if (loading) {
    return (
      <div className={containerClass}>
        <h3 className="text-base font-medium text-[var(--text-primary)] mb-3">Incidents</h3>
        <p className="text-sm text-[var(--text-muted)]">Loading…</p>
      </div>
    );
  }
  if (error) {
    return (
      <div className={containerClass}>
        <h3 className="text-base font-medium text-[var(--text-primary)] mb-3">Incidents</h3>
        <p className="text-sm text-red-300">{error}</p>
      </div>
    );
  }

  function severityBadge(s: string) {
    const label = s === "high" ? "HIGH" : s === "medium" ? "MEDIUM" : s.toUpperCase();
    if (s === "high") return <span className="rounded-md border border-red-900/40 bg-red-950/30 text-red-200 px-2 py-0.5 text-xs font-medium">{label}</span>;
    if (s === "medium") return <span className="rounded-md border border-amber-900/40 bg-amber-950/30 text-amber-200 px-2 py-0.5 text-xs font-medium">{label}</span>;
    return <span className="rounded-md border border-white/10 bg-white/5 text-[var(--text-muted)] px-2 py-0.5 text-xs font-medium">{label}</span>;
  }

  function statusPill(st: string) {
    const label = st === "critical" ? "CRITICAL" : st.charAt(0).toUpperCase() + st.slice(1);
    if (st === "critical") return <span className="rounded-md border border-red-900/40 bg-red-950/30 text-red-200 px-2 py-0.5 text-xs font-medium">{label}</span>;
    if (st === "open") return <span className="rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/20 text-emerald-200 px-2 py-0.5 text-xs font-medium">{label}</span>;
    return <span className="rounded-md border border-white/10 bg-white/5 text-[var(--text-muted)] px-2 py-0.5 text-xs font-medium">{label}</span>;
  }

  return (
    <div className={containerClass}>
      <h3 className="text-base font-medium text-[var(--text-primary)] mb-3">Incidents</h3>
      {incidents.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">No incidents in the last 7 days.</p>
      ) : (
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-[var(--border-subtle)]">
              <th className="text-left py-3 pr-4 uppercase text-xs tracking-wider text-[var(--text-muted)] font-medium">Created At</th>
              <th className="text-left py-3 pr-4 uppercase text-xs tracking-wider text-[var(--text-muted)] font-medium">Farmer ID</th>
              <th className="text-left py-3 pr-4 uppercase text-xs tracking-wider text-[var(--text-muted)] font-medium">Region</th>
              <th className="text-left py-3 pr-4 uppercase text-xs tracking-wider text-[var(--text-muted)] font-medium">Problem Type</th>
              <th className="text-left py-3 pr-4 uppercase text-xs tracking-wider text-[var(--text-muted)] font-medium">Severity</th>
              <th className="text-left py-3 uppercase text-xs tracking-wider text-[var(--text-muted)] font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {incidents.map((inc) => (
              <tr key={inc.id} className="border-b border-[var(--border-subtle)] hover:bg-white/5 transition-colors duration-150">
                <td className="py-3 pr-4 text-[var(--text-secondary)]">
                  {new Date(inc.created_at).toLocaleDateString()}
                </td>
                <td className="py-3 pr-4 text-[var(--text-secondary)]">{inc.farmer_id}</td>
                <td className="py-3 pr-4 text-[var(--text-secondary)]">{inc.region}</td>
                <td className="py-3 pr-4 text-[var(--text-secondary)]">{inc.problem_type}</td>
                <td className="py-3 pr-4">{severityBadge(inc.severity)}</td>
                <td className="py-3">{statusPill(inc.status)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
