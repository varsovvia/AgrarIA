import Sparkline from "./charts/Sparkline";

interface KPICardCompactProps {
  label: string;
  value: string | number;
  sparkData?: number[];
}

export default function KPICardCompact({ label, value, sparkData }: KPICardCompactProps) {
  return (
    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-3 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150">
      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-0.5">{label}</p>
      <p className="text-lg font-semibold text-[var(--text-primary)]">{value}</p>
      {sparkData && sparkData.length > 0 && (
        <div className="mt-1 h-6 -mb-1">
          <Sparkline data={sparkData} height={20} />
        </div>
      )}
    </div>
  );
}
