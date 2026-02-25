import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export type AlertDayPoint = { date: string; count: number };

const ACCENT = "#166534";
const MUTED = "rgba(22, 101, 52, 0.4)";

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div
      className="rounded-md border border-white/10 bg-[#1a1f26] px-3 py-2 text-sm shadow-lg"
      style={{ borderColor: "rgba(255,255,255,0.1)" }}
    >
      <p className="text-[#94a3b8] text-xs mb-0.5">
        {new Date(label).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
      </p>
      <p className="text-[#f1f5f9] font-medium">{payload[0].value} alert events</p>
    </div>
  );
}

interface AlertActivityMiniChartProps {
  data: AlertDayPoint[];
  height?: number;
}

export default function AlertActivityMiniChart({
  data,
  height = 80,
}: AlertActivityMiniChartProps) {
  if (data.length === 0) return null;
  const chartData = data.map((d) => ({
    ...d,
    shortLabel: new Date(d.date).toLocaleDateString(undefined, { weekday: "short" }),
  }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={chartData} margin={{ top: 4, right: 8, left: 8, bottom: 4 }}>
        <XAxis
          dataKey="shortLabel"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 9 }}
        />
        <YAxis
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 9 }}
          allowDecimals={false}
          width={20}
        />
        <Tooltip content={<CustomTooltip />} />
        <Bar
          dataKey="count"
          fill={MUTED}
          stroke={ACCENT}
          strokeWidth={1}
          radius={[2, 2, 0, 0]}
          isAnimationActive
          animationDuration={500}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
