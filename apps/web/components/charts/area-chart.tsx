import { usd } from "@/lib/client/format";
import { equityPaths, type SeriesPoint } from "@/lib/client/equity-path";

/**
 * Equity area chart with an optional dashed Floor target line (drawn when points carry `floorUsd`).
 * Uses the same path scaling as the equity chart. Needs 2+ points, otherwise renders nothing:
 * show an EmptyState in that case. Server-renderable; range tabs belong to the page.
 */
export function AreaChart({ points, width = 900, height = 260, showAxis = true, className }: { points: readonly SeriesPoint[]; width?: number; height?: number; showAxis?: boolean; className?: string }) {
  const paths = equityPaths(points, width, height);
  if (!paths) return null;
  const first = points[0]!;
  const last = points.at(-1)!;
  const hasFloor = paths.floor !== "";
  const up = Number(last.equityUsd) >= Number(first.equityUsd);
  const date = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  const label = `Equity from ${usd(first.equityUsd)} to ${usd(last.equityUsd)}, ${date(first.at)} to ${date(last.at)}${hasFloor ? ", with the Floor target line" : ""}`;
  const stroke = up ? "var(--forest)" : "var(--rose)";
  return (
    <figure className={className}>
      <div className="relative">
        <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={label} preserveAspectRatio="none">
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2={width} y1={height * f} y2={height * f} stroke="var(--border)" strokeWidth="1" vectorEffect="non-scaling-stroke" opacity="0.7" />
          ))}
          <path d={`${paths.equity} L${width},${height} L0,${height} Z`} fill={stroke} opacity="0.1" />
          {hasFloor && <path d={paths.floor} fill="none" stroke="var(--rose)" strokeDasharray="6 5" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
          <path d={paths.equity} fill="none" stroke={stroke} strokeWidth="2.25" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {showAxis && (
          <>
            <span className="num pointer-events-none absolute left-0 top-0 text-[10px] text-ink-soft">{usd(paths.max, 0)}</span>
            <span className="num pointer-events-none absolute bottom-0 left-0 text-[10px] text-ink-soft">{usd(paths.min, 0)}</span>
          </>
        )}
      </div>
      <figcaption className="mt-2 flex flex-wrap justify-between gap-2 text-xs text-ink-soft">
        <span className="num">{date(first.at)}</span>
        <span className="flex gap-4">
          <span className={up ? "text-forest" : "text-rose"}>━ Equity</span>
          {hasFloor && <span className="text-rose">┅ Floor target</span>}
        </span>
        <span className="num">{date(last.at)}</span>
      </figcaption>
    </figure>
  );
}
