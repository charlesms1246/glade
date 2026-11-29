"use client";

import { useId, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/components/ui/cn";
import { usd } from "@/lib/client/format";
import { equityPaths, type SeriesPoint } from "@/lib/client/equity-path";

const Y_TICKS = [0, 0.25, 0.5, 0.75, 1];
const X_TICKS = 5;

/**
 * Equity area chart with an optional dashed Floor target line (drawn when points carry `floorUsd`).
 * Uses the same path scaling as the equity chart. Labelled price axis on the right, time axis below,
 * and a marker callout that follows the pointer (or the arrow keys when the chart has focus).
 * Needs 2+ points, otherwise renders nothing: show an EmptyState in that case. Range tabs belong to the page.
 */
export function AreaChart({ points, width = 900, height = 260, showAxis = true, className }: { points: readonly SeriesPoint[]; width?: number; height?: number; showAxis?: boolean; className?: string }) {
  const gid = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const paths = equityPaths(points, width, height);
  if (!paths) return null;
  const first = points[0]!;
  const last = points.at(-1)!;
  const hasFloor = paths.floor !== "";
  const up = Number(last.equityUsd) >= Number(first.equityUsd);
  const t0 = Date.parse(first.at);
  const span = Math.max(1, Date.parse(last.at) - t0);
  const short = span < 2 * 86_400_000;
  const date = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const tick = (ms: number) =>
    new Date(ms).toLocaleString("en-US", short ? { hour: "2-digit", minute: "2-digit", timeZone: "UTC" } : { month: "short", day: "numeric", timeZone: "UTC" });
  const stamp = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short" });
  const label = `Equity from ${usd(first.equityUsd)} to ${usd(last.equityUsd)}, ${date(first.at)} to ${date(last.at)}${hasFloor ? ", with the Floor target line" : ""}`;
  const stroke = up ? "var(--accent-ink)" : "var(--alert)";

  // Fractions of the plot box (0..1) for HTML overlays, so markers stay round however the SVG scales.
  const fx = (p: SeriesPoint) => (Date.parse(p.at) - t0) / span;
  const fy = (v: number) => 1 - (v - paths.min) / (paths.max - paths.min);
  const i = hover ?? points.length - 1;
  const p = points[i]!;
  const px = fx(p);
  const py = fy(Number(p.equityUsd));

  const nearest = (frac: number) => {
    let best = 0;
    for (let k = 1; k < points.length; k++) if (Math.abs(fx(points[k]!) - frac) < Math.abs(fx(points[best]!) - frac)) best = k;
    return best;
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHover(nearest((e.clientX - r.left) / Math.max(1, r.width)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      setHover(Math.min(points.length - 1, Math.max(0, i + (e.key === "ArrowLeft" ? -1 : 1))));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setHover(e.key === "Home" ? 0 : points.length - 1);
    } else if (e.key === "Escape") setHover(null);
  };

  return (
    <figure className={className}>
      <div className={cn("grid", showAxis ? "grid-cols-[1fr_4.5rem]" : "grid-cols-1")}>
        <div
          className="relative cursor-crosshair rounded-lg focus-visible:outline-offset-4"
          role="group"
          tabIndex={0}
          aria-label="Inspect equity points: left and right arrow keys move the marker"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          <svg viewBox={`0 0 ${width} ${height}`} className="block h-auto w-full overflow-visible" role="img" aria-label={label} preserveAspectRatio="none">
            <defs>
              <linearGradient id={`fill-${gid}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={stroke} stopOpacity="0.28" />
                <stop offset="100%" stopColor={stroke} stopOpacity="0" />
              </linearGradient>
            </defs>
            {Y_TICKS.map((f) => (
              <line key={f} x1="0" x2={width} y1={height * f} y2={height * f} stroke="var(--line)" strokeWidth="1" vectorEffect="non-scaling-stroke" strokeDasharray={f === 1 ? undefined : "2 4"} />
            ))}
            <path d={`${paths.equity} L${width},${height} L0,${height} Z`} fill={`url(#fill-${gid})`} />
            {hasFloor && <path d={paths.floor} fill="none" stroke="var(--alert)" strokeDasharray="6 5" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
            <path d={paths.equity} fill="none" stroke={stroke} strokeWidth="2.25" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>

          {/* Marker: vertical guide, dot and value callout. */}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-fg-soft/40" style={{ left: `${px * 100}%` }} />
          <div
            aria-hidden
            className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg"
            style={{ left: `${px * 100}%`, top: `${py * 100}%`, background: stroke, boxShadow: `0 0 0 4px color-mix(in oklab, ${stroke} 25%, transparent)` }}
          />
          <div
            className={cn("pointer-events-none absolute top-0 z-10 rounded-xl border border-border bg-raised px-3 py-2 shadow-lg", px > 0.6 ? "-translate-x-[calc(100%+0.75rem)]" : "translate-x-3")}
            style={{ left: `${px * 100}%` }}
            aria-live={hover === null ? undefined : "polite"}
          >
            <p className="num text-sm font-semibold text-fg">{usd(p.equityUsd)}</p>
            {p.floorUsd !== null && <p className="num text-[11px] text-fg-soft">target {usd(p.floorUsd)}</p>}
            <p className="num text-[11px] text-fg-soft">{stamp(p.at)}</p>
          </div>
        </div>

        {showAxis && (
          <div aria-hidden className="relative">
            {Y_TICKS.map((f) => (
              <span key={f} className="num pointer-events-none absolute right-0 -translate-y-1/2 text-[11px] text-fg-soft" style={{ top: `${f * 100}%` }}>
                {usd(paths.max - f * (paths.max - paths.min), 0)}
              </span>
            ))}
          </div>
        )}
      </div>

      {showAxis && (
        <div aria-hidden className={"relative mr-[4.5rem] mt-2 h-4"}>
          {Array.from({ length: X_TICKS }, (_, k) => {
            const f = k / (X_TICKS - 1);
            return (
              <span
                key={k}
                className={cn("num absolute text-[11px] text-fg-soft", k === 0 ? "" : k === X_TICKS - 1 ? "-translate-x-full" : "-translate-x-1/2")}
                style={{ left: `${f * 100}%` }}
              >
                {tick(t0 + f * span)}
              </span>
            );
          })}
        </div>
      )}

      <figcaption className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-fg-soft">
        <span className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-5 rounded-full" style={{ background: stroke }} />
          Equity
        </span>
        {hasFloor && (
          <span className="flex items-center gap-2">
            <span aria-hidden className="w-5 border-t-[1.5px] border-dashed border-alert" />
            Floor target
          </span>
        )}
        <span className="num ml-auto">
          {date(first.at)} – {date(last.at)} · UTC
        </span>
      </figcaption>
    </figure>
  );
}
