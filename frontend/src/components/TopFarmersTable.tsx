import Sparkline from "./charts/Sparkline";

export type FarmerRow = { farmer_id: string; count: number; sparkData: number[] };

interface TopFarmersTableProps {
  data: FarmerRow[];
  maxRows?: number;
}

export default function TopFarmersTable({ data, maxRows = 5 }: TopFarmersTableProps) {
  const rows = data.slice(0, maxRows);
  return (
    <div className="rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-4 hover:shadow-md hover:-translate-y-0.5 transition-all duration-150 overflow-hidden">
      <h3 className="text-sm font-medium text-[var(--text-primary)] mb-3">Top farmers by incidents</h3>
      {rows.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">No incidents in the last 7 days.</p>
      ) : (
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-[var(--border-subtle)]">
            <th className="text-left py-2 pr-3 text-[var(--text-muted)] font-medium">Farmer</th>
            <th className="text-right py-2 pr-2 text-[var(--text-muted)] font-medium">Count</th>
            <th className="w-16 py-2 text-[var(--text-muted)] font-medium">Trend</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.farmer_id} className="border-b border-[var(--border-subtle)] last:border-0">
              <td className="py-2 pr-3 text-[var(--text-primary)]">{row.farmer_id}</td>
              <td className="text-right py-2 pr-2 text-[var(--text-secondary)]">{row.count}</td>
              <td className="py-1 w-16 h-6">
                {row.sparkData.length > 0 ? (
                  <Sparkline data={row.sparkData} height={16} />
                ) : (
                  <span className="text-[var(--text-muted)]">—</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      )}
    </div>
  );
}
