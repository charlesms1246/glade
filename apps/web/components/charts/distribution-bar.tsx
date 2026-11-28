import { pct } from "@/lib/client/format";

export interface Slice {
  label: string;
  value: number;
  /** CSS colour; defaults cycle through the chart palette. */
  color?: string;
}

const palette = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

/** Stacked horizontal bar with a legend (label and share). Zero and negative slices are skipped. Server-renderable. */
export function DistributionBar({ slices, className }: { slices: readonly Slice[]; className?: string }) {
  const items = slices.filter((s) => s.value > 0).map((s, i) => ({ ...s, color: s.color ?? palette[i % palette.length]! }));
  const total = items.reduce((a, s) => a + s.value, 0);
  if (total <= 0) return null;
  const label = `Distribution: ${items.map((s) => `${s.label} ${pct(s.value / total)}`).join(", ")}`;
  return (
    <div className={className}>
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={label}>
        {items.map((s) => (
          <div key={s.label} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
        {items.map((s) => (
          <li key={s.label} className="flex items-center gap-2">
            <span aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
            <span className="text-ink-soft">{s.label}</span>
            <span className="num font-medium">{pct(s.value / total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
