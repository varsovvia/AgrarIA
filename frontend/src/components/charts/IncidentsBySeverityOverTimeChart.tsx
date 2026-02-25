import { useId } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export type SeverityDayPoint = { date: string; shortLabel: string; high: number; medium: number; low: number };

interface IncidentsBySeverityOverTimeChartProps {
  data: SeverityDayPoint[];
  height?: number;
}

const RED = "#991b1b";
const AMBER = "#92400e";
const SLATE = "#475569";

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number; color: string }[];
  label?: string;
}) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div
      className="rounded-md border border-white/10 bg-[#1a1f26] px-3 py-2 text-sm shadow-lg"
      style={{ borderColor: "rgba(255,255,255,0.1)" }}
    >
      <p className="text-[#94a3b8] text-xs mb-1">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="text-[#f1f5f9] text-xs" style={{ color: p.color }}>
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
}

export default function IncidentsBySeverityOverTimeChart({
  data,
  height = 180,
}: IncidentsBySeverityOverTimeChartProps) {
  const id = useId().replace(/:/g, "");
  if (data.length === 0) return null;
  const chartData = data.map((d) => ({
    ...d,
    shortLabel: d.shortLabel || new Date(d.date).toLocaleDateString(undefined, { weekday: "short" }),
  }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
        <defs>
          <linearGradient id={`sevHigh-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={RED} stopOpacity={0.5} />
            <stop offset="100%" stopColor={RED} stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`sevMedium-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={AMBER} stopOpacity={0.4} />
            <stop offset="100%" stopColor={AMBER} stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`sevLow-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SLATE} stopOpacity={0.35} />
            <stop offset="100%" stopColor={SLATE} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="2 2" stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis
          dataKey="shortLabel"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 10 }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 10 }}
          allowDecimals={false}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="low"
          stackId="1"
          stroke={SLATE}
          fill={`url(#sevLow-${id})`}
          strokeWidth={1.5}
          isAnimationActive
          animationDuration={600}
        />
        <Area
          type="monotone"
          dataKey="medium"
          stackId="1"
          stroke={AMBER}
          fill={`url(#sevMedium-${id})`}
          strokeWidth={1.5}
          isAnimationActive
          animationDuration={600}
        />
        <Area
          type="monotone"
          dataKey="high"
          stackId="1"
          stroke={RED}
          fill={`url(#sevHigh-${id})`}
          strokeWidth={1.5}
          isAnimationActive
          animationDuration={600}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
