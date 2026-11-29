import { usd } from "@/lib/client/format";

/** Horizontal anchor for a label at `p` percent, so labels near an edge stay inside the bar. */
const anchor = (p: number) => (p < 18 ? "left-0" : p > 82 ? "right-0" : "-translate-x-1/2");
const anchorStyle = (p: number) => (p < 18 || p > 82 ? undefined : { left: `${p.toFixed(2)}%` });

/**
 * Bell range: a horizontal track with the ±band as a light outlined band around the estimate, an outlined
 * marker at the close and a solid lime marker at the estimate.
 * The close label sits above the track and the estimate label below it, so labels never cover a marker.
 * Colours follow the surrounding text colour, so it reads on any surface in both themes.
 * `band` is a fraction (0.012 = ±1.2%). `hideValues` omits the numbers (illustrations).
 * `tone="dark"` forces the feature-surface text colour. Server-renderable.
 */
export function RangeBar({
  close,
  estimate,
  band,
  hideValues = false,
  tone = "light",
  className,
}: {
  close: number;
  estimate: number;
  band: number;
  hideValues?: boolean;
  tone?: "light" | "dark";
  className?: string;
}) {
  const lo = estimate * (1 - band);
  const hi = estimate * (1 + band);
  const min = Math.min(close, lo);
  const max = Math.max(close, hi);
  const pad = Math.max((max - min) * 0.12, 1e-9);
  const d0 = min - pad;
  const span = max + pad - d0;
  const p = (v: number) => ((v - d0) / span) * 100;
  const pc = p(close);
  const pe = p(estimate);
  const gap = close === 0 ? 0 : estimate / close - 1;
  const label = hideValues
    ? "Illustration of a Bell range: the estimate sits away from the close, inside a shaded error band"
    : `Close ${usd(close)}, estimate ${usd(estimate)} (${gap >= 0 ? "+" : "−"}${(Math.abs(gap) * 100).toFixed(2)}%), range ${usd(lo)} to ${usd(hi)}`;
  return (
    <div role="img" aria-label={label} className={[tone === "dark" ? "text-on-feature" : "", className].filter(Boolean).join(" ")}>
      {/* Close label: above the track. */}
      <div className="relative h-9">
        <div className={`absolute bottom-1 whitespace-nowrap ${anchor(pc)} ${pc > 82 ? "text-right" : pc < 18 ? "text-left" : "text-center"}`} style={anchorStyle(pc)}>
          <p className="label !text-current opacity-60">Close</p>
          {!hideValues && <p className="num text-sm leading-4">{usd(close)}</p>}
        </div>
      </div>

      {/* Track, band and markers. */}
      <div className="relative h-6">
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-current opacity-20" />
        <div
          className="absolute top-1/2 h-4 -translate-y-1/2 rounded-full border border-current/30 bg-current/10"
          style={{ left: `${p(lo).toFixed(2)}%`, width: `${(p(hi) - p(lo)).toFixed(2)}%` }}
        />
        {/* Close: outlined ring with a tick through the track. */}
        <div className="absolute top-0 h-6 w-px -translate-x-1/2 bg-current opacity-50" style={{ left: `${pc.toFixed(2)}%` }} />
        <div className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-current" style={{ left: `${pc.toFixed(2)}%` }} />
        {/* Estimate: solid lime with a soft halo. */}
        <div
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent-ink bg-accent shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_22%,transparent)]"
          style={{ left: `${pe.toFixed(2)}%` }}
        />
      </div>

      {/* Estimate label: below the track. */}
      <div className="relative h-9">
        <div className={`absolute top-1 whitespace-nowrap ${anchor(pe)} ${pe > 82 ? "text-right" : pe < 18 ? "text-left" : "text-center"}`} style={anchorStyle(pe)}>
          {!hideValues && <p className="num text-sm font-medium leading-4">{usd(estimate)}</p>}
          <p className="label !text-current opacity-60">Estimate</p>
        </div>
      </div>

      {!hideValues && (
        <p className="num mt-2 flex items-center gap-2 text-xs opacity-65">
          <span aria-hidden className="inline-block h-2.5 w-5 rounded-full border border-current/30 bg-current/10" />
          range {usd(lo)} to {usd(hi)} (±{(band * 100).toFixed(1)}%)
        </p>
      )}
    </div>
  );
}
