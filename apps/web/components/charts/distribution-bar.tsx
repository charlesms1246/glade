import { pct } from "@/lib/client/format";

export interface Slice {
  label: string;
  value: number;
  /** CSS colour; defaults cycle through the chart palette. */
  color?: string;
}

const palette = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

/**
 * Stacked horizontal bar with a legend (label, share and, with `format`, the amount). Zero and negative slices are skipped.
 * Server-renderable.
 */
export function DistributionBar({ slices, format, className }: { slices: readonly Slice[]; format?: (v: number) => string; className?: string }) {
  const items = slices.filter((s) => s.value > 0).map((s, i) => ({ ...s, color: s.color ?? palette[i % palette.length]! }));
  const total = items.reduce((a, s) => a + s.value, 0);
  if (total <= 0) return null;
  const label = `Distribution: ${items.map((s) => `${s.label} ${pct(s.value / total)}`).join(", ")}`;
  return (
    <div className={className}>
      <div className="flex h-4 gap-1 overflow-hidden rounded-full" role="img" aria-label={label}>
        {items.map((s) => (
          <div key={s.label} className="rounded-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(s.value / total) * 100}%`, background: s.color }} />
        ))}
      </div>
      <ul className="mt-5 grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-x-6 gap-y-3 text-sm">
        {items.map((s) => (
          <li key={s.label} className="flex items-center gap-2.5">
            <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
            <span className="min-w-0 flex-1 truncate text-fg-soft">{s.label}</span>
            <span className="num text-right">
              <span className="font-medium">{pct(s.value / total)}</span>
              {format && <span className="block text-[11px] text-fg-soft">{format(s.value)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
