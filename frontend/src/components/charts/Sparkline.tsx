import { useId } from "react";
import { AreaChart, Area, ResponsiveContainer } from "recharts";

const ACCENT = "#166534";

interface SparklineProps {
  data: number[];
  height?: number;
}

export default function Sparkline({ data, height = 24 }: SparklineProps) {
  const id = useId().replace(/:/g, "");
  if (data.length === 0) return null;
  const chartData = data.map((v) => ({ value: v }));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={chartData} margin={{ top: 0, right: 0, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`sparkGrad-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={ACCENT} stopOpacity={0.35} />
            <stop offset="100%" stopColor={ACCENT} stopOpacity={0} />
          </linearGradient>
        </defs>
        <Area
          type="monotone"
          dataKey="value"
          stroke={ACCENT}
          strokeWidth={1}
          fill={`url(#sparkGrad-${id})`}
          isAnimationActive
          animationDuration={400}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
