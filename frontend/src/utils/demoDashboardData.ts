import { REGION_CENTROIDS, REGION_SUB_CLUSTERS } from "./regionCoordinates";

/** Seeded RNG for stable demo data across reloads. */
function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(42);

function pick<T>(arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

export type DemoIncident = {
  id: string;
  farmer_id: string;
  region: string;
  lat: number | null;
  lon: number | null;
  message: string;
  problem_type: string;
  severity: string;
  status: string;
  summary: string;
  recommended_actions: string;
  created_at: string;
};

export type DemoSummary = {
  total_incidents: number;
  high_risk_count: number;
  by_type: Record<string, number>;
  by_region: Record<string, number>;
  last_7_days_daily: { date: string; count: number }[];
  alerts: { region: string; problem_type: string; count: number; window_days: number; message: string }[];
};

export type DemoDashboardData = {
  summary: DemoSummary;
  incidents: DemoIncident[];
  insights: string[];
};

const REGIONS = ["North", "South", "Central"];
const TYPES = ["water_stress", "pest", "nutrient_deficiency", "other"];

function getDayKeys(): string[] {
  const today = new Date();
  return range(7).map((i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().split("T")[0];
  });
}

export function generateDemoDashboardData(): DemoDashboardData {
  const dayKeys = getDayKeys();

  // Weekday pattern: Mon–Fri higher, Sat–Sun lower. Day 4 (index 3) has a spike.
  const baseByDay = dayKeys.map((_, i) => {
    const dow = (new Date(dayKeys[i]).getDay() + 6) % 7; // Mon=0, Sun=6
    const isWeekend = dow >= 5;
    const base = isWeekend ? 3 : 7;
    const spike = i === 3 ? 12 : 0;
    return base + spike + Math.floor(rng() * 4);
  });

  const total = baseByDay.reduce((a, b) => a + b, 0);
  const farmers = range(12).map((i) => `farmer_${String(i + 1).padStart(3, "0")}`);

  // Build incidents with controlled distribution so North + water_stress dominate
  const incidents: DemoIncident[] = [];
  let id = 1;
  const typeWeights = [0.45, 0.28, 0.18, 0.09]; // water_stress, pest, nutrient_deficiency, other
  const regionWeights = [0.52, 0.30, 0.18]; // North, South, Central

  function weightedPick<T>(arr: T[], weights: number[]): T {
    let r = rng();
    for (let i = 0; i < arr.length; i++) {
      r -= weights[i] ?? 1 / arr.length;
      if (r <= 0) return arr[i];
    }
    return arr[arr.length - 1];
  }

  dayKeys.forEach((date, dayIdx) => {
    const count = baseByDay[dayIdx];
    for (let i = 0; i < count; i++) {
      const region = weightedPick(REGIONS, regionWeights);
      const problem_type = weightedPick(TYPES, typeWeights);
      const severity = rng() < 0.22 ? "high" : rng() < 0.55 ? "medium" : "low";
      const status = rng() < 0.68 ? "open" : rng() < 0.92 ? "closed" : "critical";
      const hour = 8 + Math.floor(rng() * 10);
      const created_at = `${date}T${String(hour).padStart(2, "0")}:${String(Math.floor(rng() * 60)).padStart(2, "0")}:00.000Z`;

      const [baseLat, baseLon] = REGION_CENTROIDS[region] ?? REGION_CENTROIDS.Unknown;
      const subClusters = REGION_SUB_CLUSTERS[region] ?? [[0, 0]];
      const [dLat, dLon] = pick(subClusters);
      const jitter = 0.018;
      const lat = baseLat + dLat + (rng() - 0.5) * jitter;
      const lon = baseLon + dLon + (rng() - 0.5) * jitter;

      incidents.push({
        id: `demo-${id++}`,
        farmer_id: pick(farmers),
        region,
        lat,
        lon,
        message: `Demo incident ${problem_type} in ${region}`,
        problem_type,
        severity,
        status,
        summary: `Demo: ${problem_type} in ${region}`,
        recommended_actions: "Review and triage.",
        created_at,
      });
    }
  });

  // Derive summary from incidents for consistency
  const by_type: Record<string, number> = {};
  const by_region: Record<string, number> = {};
  const daily: Record<string, number> = {};
  const cluster: Record<string, number> = {};
  incidents.forEach((i) => {
    by_type[i.problem_type] = (by_type[i.problem_type] ?? 0) + 1;
    by_region[i.region] = (by_region[i.region] ?? 0) + 1;
    const day = i.created_at.split("T")[0];
    daily[day] = (daily[day] ?? 0) + 1;
    const key = `${i.region}|${i.problem_type}`;
    cluster[key] = (cluster[key] ?? 0) + 1;
  });

  const last_7_days_daily = dayKeys.map((date) => ({
    date,
    count: daily[date] ?? 0,
  }));

  const high_risk_count = incidents.filter(
    (i) => i.severity === "high" || i.status === "critical"
  ).length;

  const alerts: DemoSummary["alerts"] = [];
  Object.entries(cluster).forEach(([key, cnt]) => {
    if (cnt >= 5) {
      const [region, problem_type] = key.split("|");
      alerts.push({
        region,
        problem_type,
        count: cnt,
        window_days: 7,
        message: `Cluster of ${cnt} ${problem_type} incidents in ${region} in last 7 days. Possible emerging pattern.`,
      });
    }
  });

  const summary: DemoSummary = {
    total_incidents: incidents.length,
    high_risk_count,
    by_type,
    by_region,
    last_7_days_daily,
    alerts,
  };

  // Simulated prior week for trend
  const priorWeekTotal = Math.floor(total * 0.72);
  const pctChange = priorWeekTotal > 0
    ? Math.round(((total - priorWeekTotal) / priorWeekTotal) * 100)
    : 0;

  const insights: string[] = [];
  if (pctChange > 0) insights.push(`+${pctChange}% incidents vs previous week`);
  if (by_region.North > incidents.length * 0.45) insights.push("North region trending up");
  if (alerts.some((a) => a.problem_type === "water_stress"))
    insights.push("Water stress cluster detected in North");

  return { summary, incidents, insights };
}
