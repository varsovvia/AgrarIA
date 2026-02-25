import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

export type TypePoint = { type: string; count: number };

interface IncidentsByTypeChartProps {
  data: Record<string, number> | TypePoint[];
  height?: number;
}

const ACCENT = "#166534";
const MUTED = "rgba(22, 101, 52, 0.35)";

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length || !label) return null;
  return (
    <div
      className="rounded-md border border-white/10 bg-[#1a1f26] px-3 py-2 text-sm shadow-lg"
      style={{ borderColor: "rgba(255,255,255,0.1)" }}
    >
      <p className="text-[#94a3b8] text-xs mb-0.5">{label}</p>
      <p className="text-[#f1f5f9] font-medium">{payload[0].value} incidents</p>
    </div>
  );
}

export default function IncidentsByTypeChart({ data, height = 200 }: IncidentsByTypeChartProps) {
  const chartData = Array.isArray(data)
    ? data.map((d) => ({ type: d.type.charAt(0).toUpperCase() + d.type.slice(1), count: d.count }))
    : Object.entries(data).map(([type, count]) => ({
        type: type.charAt(0).toUpperCase() + type.slice(1),
        count,
      }));
  if (chartData.length === 0) return null;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={chartData}
        layout="vertical"
        margin={{ top: 8, right: 8, left: 8, bottom: 8 }}
      >
        <XAxis
          type="number"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#64748b", fontSize: 10 }}
          allowDecimals={false}
        />
        <YAxis
          type="category"
          dataKey="type"
          axisLine={false}
          tickLine={false}
          tick={{ fill: "#94a3b8", fontSize: 11 }}
          width={80}
        />
        <Tooltip content={<CustomTooltip />} />
        <Bar
          dataKey="count"
          fill={MUTED}
          stroke={ACCENT}
          strokeWidth={1}
          radius={[0, 4, 4, 0]}
          isAnimationActive
          animationDuration={500}
          animationEasing="ease-out"
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
