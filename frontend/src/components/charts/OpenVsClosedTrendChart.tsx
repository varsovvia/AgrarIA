import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export type OpenClosedPoint = { date: string; shortLabel: string; open: number; closed: number };

const ACCENT = "#166534";
const SLATE = "#475569";

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { name: string; value: number }[];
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
        <p key={p.name} className="text-[#f1f5f9] text-xs">
          {p.name}: {p.value}
        </p>
      ))}
    </div>
  );
}

interface OpenVsClosedTrendChartProps {
  data: OpenClosedPoint[];
  height?: number;
}

export default function OpenVsClosedTrendChart({ data, height = 160 }: OpenVsClosedTrendChartProps) {
  if (data.length === 0) return null;
  const chartData = data.map((d) => ({
    ...d,
    shortLabel: d.shortLabel || new Date(d.date).toLocaleDateString(undefined, { weekday: "short" }),
  }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 8, bottom: 8 }}>
        <defs>
          <linearGradient id="openGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={ACCENT} stopOpacity={0.45} />
            <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="closedGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SLATE} stopOpacity={0.35} />
            <stop offset="100%" stopColor={SLATE} stopOpacity={0} />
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
          dataKey="closed"
          stackId="1"
          stroke={SLATE}
          fill="url(#closedGrad)"
          strokeWidth={1.5}
          name="Closed"
          isAnimationActive
          animationDuration={600}
        />
        <Area
          type="monotone"
          dataKey="open"
          stackId="1"
          stroke={ACCENT}
          fill="url(#openGrad)"
          strokeWidth={1.5}
          name="Open"
          isAnimationActive
          animationDuration={600}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
