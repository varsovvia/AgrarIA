import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export type IncidentDayPoint = { date: string; count: number };

interface IncidentsOverTimeChartProps {
  data: IncidentDayPoint[];
  height?: number;
}

const ACCENT = "#166534";

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div
      className="rounded-md border border-white/10 bg-[#1a1f26] px-3 py-2 text-sm shadow-lg"
      style={{ borderColor: "rgba(255,255,255,0.1)" }}
    >
      <p className="text-[#94a3b8] text-xs mb-0.5">
        {new Date(label).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
      </p>
      <p className="text-[#f1f5f9] font-medium">{payload[0].value} incidents</p>
    </div>
  );
}

export default function IncidentsOverTimeChart({ data, height = 200 }: IncidentsOverTimeChartProps) {
  if (data.length === 0) return null;

  const chartData = data.map((d) => ({
    ...d,
    shortLabel: new Date(d.date).toLocaleDateString(undefined, { weekday: "short" }),
  }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart
        data={chartData}
        margin={{ top: 8, right: 8, left: 8, bottom: 8 }}
      >
        <defs>
          <linearGradient id="incidentsGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={ACCENT} stopOpacity={0.4} />
            <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
          </linearGradient>
        </defs>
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
          dataKey="count"
          stroke={ACCENT}
          strokeWidth={2}
          fill="url(#incidentsGradient)"
          isAnimationActive
          animationDuration={600}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
