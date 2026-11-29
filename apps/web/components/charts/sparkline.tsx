/**
 * Tiny trend line for list rows, with a soft area under it. Accent when the last value is at or above the first,
 * the alert style (full text color, dashed) otherwise, so a fall reads without relying on color. Needs 2+ values.
 */
export function Sparkline({ values, width = 80, height = 28, label, className }: { values: readonly number[]; width?: number; height?: number; label?: string; className?: string }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const d = values.map((v, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * width).toFixed(1)},${(height - 2 - ((v - lo) / span) * (height - 4)).toFixed(1)}`).join("");
  const up = values.at(-1)! >= values[0]!;
  const stroke = up ? "var(--accent-ink)" : "var(--alert)";
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} className={className} role="img" aria-label={label ?? `Trend ${up ? "up" : "down"} over the period`}>
      <path d={`${d}L${width},${height}L0,${height}Z`} fill={stroke} opacity="0.12" />
      <path d={d} fill="none" stroke={stroke} strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={up ? undefined : "3 2"} />
    </svg>
  );
}
