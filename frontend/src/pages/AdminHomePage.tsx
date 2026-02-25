import { useEffect, useState, useMemo } from "react";
import { motion } from "framer-motion";
import MetricsBlock from "../components/MetricsBlock";
import BureaucracySection from "../components/BureaucracySection";
import DroneSection from "../components/DroneSection";
import IncidentsOverTimeChart from "../components/charts/IncidentsOverTimeChart";
import IncidentsBySeverityOverTimeChart from "../components/charts/IncidentsBySeverityOverTimeChart";
import IncidentsByTypeChart from "../components/charts/IncidentsByTypeChart";
import IncidentsByRegionChart from "../components/charts/IncidentsByRegionChart";
import OpenVsClosedTrendChart from "../components/charts/OpenVsClosedTrendChart";
import AlertActivityMiniChart from "../components/AlertActivityMiniChart";
import KPICardCompact from "../components/KPICardCompact";
import OperationsSnapshotBlock from "../components/OperationsSnapshotBlock";
import TopFarmersTable from "../components/TopFarmersTable";
import AlertHeatmapCard from "../components/AlertHeatmapCard";
import { useAuth } from "../context/AuthContext";
import { useDemoMode } from "../context/DemoModeContext";
import { trackMetric, api } from "../api/client";
import { generateDemoDashboardData } from "../utils/demoDashboardData";

type Summary = {
  total_incidents: number;
  high_risk_count: number;
  by_type: Record<string, number>;
  by_region: Record<string, number>;
  last_7_days_daily: { date: string; count: number }[];
  alerts: { region: string; problem_type: string; count: number }[];
};

type Incident = {
  id: string;
  farmer_id: string;
  region: string;
  lat?: number | null;
  lon?: number | null;
  problem_type: string;
  severity: string;
  status: string;
  created_at: string;
};

function communityRiskLevel(total: number, highRisk: number): string {
  if (total === 0) return "LOW";
  const ratio = highRisk / total;
  if (ratio >= 0.4) return "HIGH";
  if (ratio >= 0.2) return "MEDIUM";
  return "LOW";
}

export default function AdminHomePage() {
  const { user } = useAuth();
  const { demoMode, setDemoMode } = useDemoMode();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [insights, setInsights] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [mapRegion, setMapRegion] = useState<string>("All");

  useEffect(() => {
    if (user) {
      trackMetric("page_view", user.role, user.username, { page: "admin" });
    }
  }, [user]);

  useEffect(() => {
    setLoading(true);
    if (demoMode) {
      const { summary: s, incidents: inc, insights: ins } = generateDemoDashboardData();
      setSummary(s);
      setIncidents(inc);
      setInsights(ins);
      setLoading(false);
    } else {
      Promise.all([api.adminSummary(), api.incidentsAdmin({ last_days: 7, limit: 100 })])
        .then(([s, inc]) => {
          setSummary(s);
          setIncidents(inc);
          setInsights([]);
        })
        .catch(() => {
          setSummary(null);
          setIncidents([]);
          setInsights([]);
        })
        .finally(() => setLoading(false));
    }
  }, [demoMode]);

  const {
    dailyBySeverity,
    dailyOpenClosed,
    topFarmers,
    alertActivity,
    opsSnapshot,
    kpiSparkData,
  } = useMemo(() => {
    const dayKeys = (() => {
      const today = new Date();
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today);
        d.setDate(d.getDate() - (6 - i));
        return d.toISOString().split("T")[0];
      });
    })();

    const dailyBySeverity = dayKeys.map((date) => {
      const dayIncidents = incidents.filter((i) => i.created_at.startsWith(date));
      return {
        date,
        shortLabel: new Date(date).toLocaleDateString(undefined, { weekday: "short" }),
        high: dayIncidents.filter((i) => i.severity === "high").length,
        medium: dayIncidents.filter((i) => i.severity === "medium").length,
        low: dayIncidents.filter((i) => i.severity === "low").length,
      };
    });

    const dailyOpenClosed = dayKeys.map((date) => {
      const dayIncidents = incidents.filter((i) => i.created_at.startsWith(date));
      return {
        date,
        shortLabel: new Date(date).toLocaleDateString(undefined, { weekday: "short" }),
        open: dayIncidents.filter((i) => i.status === "open").length,
        closed: dayIncidents.filter((i) => i.status !== "open").length,
      };
    });

    const farmerCounts: Record<string, { count: number; byDay: number[] }> = {};
    incidents.forEach((i) => {
      if (!farmerCounts[i.farmer_id]) {
        farmerCounts[i.farmer_id] = { count: 0, byDay: dayKeys.map(() => 0) };
      }
      farmerCounts[i.farmer_id].count++;
      const dayIdx = dayKeys.findIndex((d) => i.created_at.startsWith(d));
      if (dayIdx >= 0) farmerCounts[i.farmer_id].byDay[dayIdx]++;
    });
    const topFarmers = Object.entries(farmerCounts)
      .map(([farmer_id, { count, byDay }]) => ({ farmer_id, count, sparkData: byDay }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const alertActivity = summary?.last_7_days_daily?.map((d) => ({
      date: d.date,
      count: demoMode ? Math.min(d.count, 3) + (d.count >= 10 ? 2 : 0) : 0,
    })) ?? dayKeys.map((date) => ({ date, count: 0 }));

    const byRegion = summary?.by_region ?? {};
    const byType = summary?.by_type ?? {};
    const topRegion = Object.entries(byRegion).sort(([, a], [, b]) => b - a)[0]?.[0] ?? "—";
    const topType = Object.entries(byType).sort(([, a], [, b]) => b - a)[0]?.[0] ?? "—";
    const bySeverity: Record<string, number> = {};
    incidents.forEach((i) => { bySeverity[i.severity] = (bySeverity[i.severity] ?? 0) + 1; });
    const topSeverity = Object.entries(bySeverity).sort(([, a], [, b]) => b - a)[0]?.[0] ?? "—";
    const newest = [...incidents].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )[0];
    const meanResolutionHours = demoMode ? 18 : undefined;

    const opsSnapshot = {
      topRegion,
      topType,
      topSeverity,
      newestIncidentTime: newest?.created_at ?? "",
      activeAlertsCount: summary?.alerts?.length ?? 0,
      meanResolutionHours,
    };

    const kpiSparkData = summary?.last_7_days_daily?.map((d) => d.count) ?? [];

    return {
      dailyBySeverity,
      dailyOpenClosed,
      topFarmers,
      alertActivity,
      opsSnapshot,
      kpiSparkData,
    };
  }, [incidents, summary, demoMode]);

  if (loading && !summary) {
    return (
      <div className="w-full min-w-0 px-6 py-6">
        <p className="text-sm text-[var(--text-muted)]">Loading dashboard…</p>
      </div>
    );
  }

  const riskLevel = summary ? communityRiskLevel(summary.total_incidents, summary.high_risk_count) : "LOW";
  const openCount = incidents.filter((i) => i.status === "open").length;
  const closedCount = incidents.length - openCount;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full min-w-0 px-6 py-4 space-y-4"
    >
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="text-base font-medium text-[var(--text-primary)]">Admin Dashboard</h2>
        <label className="flex items-center gap-2 text-sm text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={demoMode}
            onChange={(e) => setDemoMode(e.target.checked)}
            className="rounded border-[var(--border-subtle)] bg-white/5 text-[var(--accent-primary)] focus:ring-[var(--accent-primary)]"
          />
          Demo Mode
        </label>
      </div>

      {insights.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {insights.map((text, i) => (
            <span
              key={i}
              className="rounded-md border border-[var(--accent-primary)]/40 bg-[var(--accent-primary)]/15 px-2.5 py-1 text-xs text-[var(--accent-primary)]"
            >
              {text}
            </span>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <KPICardCompact label="Total Incidents" value={summary?.total_incidents ?? 0} sparkData={kpiSparkData} />
        <KPICardCompact label="High Risk" value={summary?.high_risk_count ?? 0} />
        <KPICardCompact label="Active Alerts" value={summary?.alerts?.length ?? 0} />
        <KPICardCompact label="Open" value={openCount} />
        <KPICardCompact label="Closed" value={closedCount} />
        <KPICardCompact label="Risk Level" value={riskLevel} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">Incidents over time</h3>
          <IncidentsOverTimeChart data={summary?.last_7_days_daily ?? []} height={180} />
        </div>
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">By severity over time</h3>
          <IncidentsBySeverityOverTimeChart data={dailyBySeverity} height={180} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">By type</h3>
          <IncidentsByTypeChart data={summary?.by_type ?? {}} height={140} />
        </div>
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">By region</h3>
          <IncidentsByRegionChart data={summary?.by_region ?? {}} height={140} />
        </div>
        <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
          <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">Open vs closed</h3>
          <OpenVsClosedTrendChart data={dailyOpenClosed} height={140} />
        </div>
      </div>

      <AlertHeatmapCard
        incidents={incidents}
        summary={summary ? { by_region: summary.by_region, by_type: summary.by_type } : null}
        selectedRegion={mapRegion}
        onRegionChange={setMapRegion}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <OperationsSnapshotBlock {...opsSnapshot} />
        </div>
        <div className="lg:col-span-2">
          <TopFarmersTable data={topFarmers} maxRows={5} />
        </div>
      </div>

      <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4">
        <h3 className="text-sm font-medium text-[var(--text-primary)] mb-2">Alert activity</h3>
        <AlertActivityMiniChart data={alertActivity} height={80} />
      </div>

      <div className="space-y-4 pt-2">
        <MetricsBlock />
        <BureaucracySection />
        <DroneSection />
      </div>
    </motion.div>
  );
}
