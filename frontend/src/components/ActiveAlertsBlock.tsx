type Alert = { region: string; problem_type: string; count: number; message: string };

export default function ActiveAlertsBlock({ alerts }: { alerts: Alert[] }) {
  return (
    <div className="rounded-2xl bg-[var(--bg-surface)] backdrop-blur-sm border border-[var(--border-subtle)] shadow-sm p-6 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150">
      <h3 className="text-base font-medium text-[var(--text-primary)] mb-3">Active Alerts</h3>
      {alerts.length === 0 ? (
        <p className="text-sm text-[var(--text-muted)]">No emerging patterns detected.</p>
      ) : (
        <div className="space-y-3">
          {alerts.map((a, i) => (
            <div
              key={i}
              className="border-l-4 border-l-[var(--status-medium)] border border-[var(--border-subtle)] bg-amber-950/20 rounded-r p-4 flex flex-col sm:flex-row sm:items-center sm:gap-3 gap-2"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{a.region}</span>
                <span className="text-[var(--text-muted)]">—</span>
                <span className="font-semibold text-[var(--text-primary)]">{a.problem_type}</span>
                <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-xs font-medium text-[var(--text-muted)]">
                  {a.count} cases
                </span>
              </div>
              <p className="text-sm text-[var(--text-secondary)] shrink-0">{a.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
