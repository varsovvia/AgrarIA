interface OperationsSnapshotBlockProps {
  topRegion: string;
  topType: string;
  topSeverity: string;
  newestIncidentTime: string;
  activeAlertsCount: number;
  meanResolutionHours?: number;
}

const Item = ({ label, value }: { label: string; value: string | number }) => (
  <div className="flex justify-between gap-3 py-1.5 border-b border-[var(--border-subtle)] last:border-0">
    <span className="text-xs text-[var(--text-muted)]">{label}</span>
    <span className="text-xs font-medium text-[var(--text-primary)] text-right">{value}</span>
  </div>
);

export default function OperationsSnapshotBlock({
  topRegion,
  topType,
  topSeverity,
  newestIncidentTime,
  activeAlertsCount,
  meanResolutionHours,
}: OperationsSnapshotBlockProps) {
  const items: { label: string; value: string | number }[] = [
    { label: "Top region", value: topRegion || "—" },
    { label: "Top type", value: topType ? topType.replace(/_/g, " ") : "—" },
    { label: "Top severity", value: topSeverity || "—" },
    {
      label: "Newest incident",
      value: newestIncidentTime
        ? new Date(newestIncidentTime).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
          })
        : "—",
    },
    { label: "Active alerts", value: activeAlertsCount },
  ];
  if (meanResolutionHours != null) {
    items.push({ label: "Mean resolution", value: `${meanResolutionHours}h` });
  }
  return (
    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150">
      <h3 className="text-sm font-medium text-[var(--text-primary)] mb-3">Operations Snapshot</h3>
      <div className="space-y-0">
        {items.map((item) => (
          <Item key={item.label} label={item.label} value={item.value} />
        ))}
      </div>
    </div>
  );
}
