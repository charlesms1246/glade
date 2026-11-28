import { usd } from "@/lib/client/format";

/**
 * Bell range: a horizontal track with the ±band shaded around the estimate, a hollow marker at the close
 * and a filled marker at the estimate.
 * `band` is a fraction (0.012 = ±1.2%). `hideValues` omits the numbers (illustrations).
 * `tone="dark"` is for use on a forest-deep surface. Server-renderable.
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
  const pad = Math.max((max - min) * 0.18, 1e-9);
  const d0 = min - pad;
  const span = max + pad - d0;
  const pos = (v: number) => `${(((v - d0) / span) * 100).toFixed(2)}%`;
  const dark = tone === "dark";
  const ink = dark ? "text-paper" : "text-forest-deep";
  const soft = dark ? "text-paper/70" : "text-ink-soft";
  const gap = close === 0 ? 0 : estimate / close - 1;
  const label = hideValues
    ? "Illustration of a Bell range: the estimate sits away from the close, inside a shaded error band"
    : `Close ${usd(close)}, estimate ${usd(estimate)} (${gap >= 0 ? "+" : "−"}${(Math.abs(gap) * 100).toFixed(2)}%), range ${usd(lo)} to ${usd(hi)}`;
  return (
    <div role="img" aria-label={label} className={className}>
      <div className="relative h-24">
        <div className={`absolute inset-x-0 top-[3.1rem] h-px ${dark ? "bg-paper/25" : "bg-border"}`} />
        <div className={`absolute top-10 h-7 rounded-md ${dark ? "bg-moss/40" : "bg-moss/25"}`} style={{ left: pos(lo), width: `${(((hi - lo) / span) * 100).toFixed(2)}%` }} />
        <div className="absolute top-0 -translate-x-1/2 text-center" style={{ left: pos(close) }}>
          <p className="label" style={{ color: dark ? "rgb(251 248 243 / 0.7)" : undefined }}>Close</p>
          {!hideValues && <p className={`num text-sm ${ink}`}>{usd(close)}</p>}
        </div>
        <div className={`absolute top-[2.35rem] h-5 w-0.5 -translate-x-1/2 ${dark ? "bg-paper/60" : "bg-ink-soft/60"}`} style={{ left: pos(close) }} />
        <div className={`absolute top-[2.65rem] h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 ${dark ? "border-paper bg-forest-deep" : "border-ink-soft bg-surface"}`} style={{ left: pos(close) }} />
        <div className="absolute top-[2.65rem] h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-moss ring-2 ring-offset-0" style={{ left: pos(estimate), boxShadow: `0 0 0 3px ${dark ? "var(--forest-deep)" : "var(--surface)"}` }} />
        <div className="absolute bottom-0 -translate-x-1/2 text-center" style={{ left: pos(estimate) }}>
          <p className="label" style={{ color: dark ? "rgb(251 248 243 / 0.7)" : undefined }}>Estimate</p>
          {!hideValues && <p className={`num text-sm ${ink}`}>{usd(estimate)}</p>}
        </div>
      </div>
      {!hideValues && (
        <p className={`num mt-2 text-xs ${soft}`}>
          range {usd(lo)} to {usd(hi)} (±{(band * 100).toFixed(1)}%)
        </p>
      )}
    </div>
  );
}
