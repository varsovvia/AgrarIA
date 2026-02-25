import { REGION_OPTIONS, REGION_OPTIONS_NO_ALL } from "../utils/regionCoordinates";

export interface RegionSelectorProps {
  value: string;
  onChange: (region: string) => void;
  /** When true, includes "All" option (for map filter). When false, excludes it (for form/report). */
  includeAll?: boolean;
  /** Optional label. */
  label?: string;
  /** Compact pills vs styled select. Default: "select". */
  variant?: "select" | "pills";
  className?: string;
  id?: string;
}

export default function RegionSelector({
  value,
  onChange,
  includeAll = true,
  label,
  variant = "select",
  className = "",
  id,
}: RegionSelectorProps) {
  const options = includeAll ? [...REGION_OPTIONS] : [...REGION_OPTIONS_NO_ALL];

  const baseSelect =
    "rounded-lg border border-[var(--border-subtle)] bg-white/5 px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none transition-colors";

  if (variant === "pills") {
    return (
      <div className={className}>
        {label && (
          <label id={id ? `${id}-label` : undefined} className="block text-sm text-[var(--text-secondary)] mb-2">
            {label}
          </label>
        )}
        <div
          role="radiogroup"
          aria-label={label ?? "Region"}
          className="flex flex-wrap gap-1.5"
        >
          {options.map((opt) => (
            <button
              key={opt}
              type="button"
              role="radio"
              aria-checked={value === opt}
              onClick={() => onChange(opt)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                value === opt
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)]/20 text-[var(--accent-primary)]"
                  : "border-[var(--border-subtle)] bg-white/5 text-[var(--text-secondary)] hover:bg-white/10 hover:border-white/20"
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="block text-sm text-[var(--text-secondary)] mb-1">
          {label}
        </label>
      )}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label ?? "Region"}
        className={baseSelect}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}
