import { usd } from "@/lib/client/format";

export interface ReplayPoint {
  t: string;
  equity: string;
  unhedged: string;
  floor: string;
}

const W = 900;
const H = 340;
const M = { l: 64, r: 16, t: 20, b: 40 };
const mono = { fontFamily: "var(--font-montserrat)" } as const;

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/**
 * Replay chart: with-Floor equity, unhedged value and the dashed target line, with labelled axes and a callout
 * at the lowest with-Floor value. Server-renderable. Fills the height its container gives it (as a flex item or
 * inside a sized box); otherwise it keeps a 900 × 340 aspect ratio.
 */
export function ReplayChart({ series, title }: { series: readonly ReplayPoint[]; title: string }) {
  const ys = series.flatMap((p) => [Number(p.equity), Number(p.unhedged), Number(p.floor)]);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = (hi - lo) * 0.08 || 1;
  const min = lo - pad;
  const max = hi + pad;
  const iw = W - M.l - M.r;
  const ih = H - M.t - M.b;
  const n = Math.max(series.length - 1, 1);
  const x = (i: number) => M.l + (i / n) * iw;
  const y = (v: number) => M.t + ih - ((v - min) / (max - min)) * ih;
  const path = (k: "equity" | "unhedged" | "floor") => series.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(Number(p[k])).toFixed(1)}`).join("");
  const yTicks = [0, 1, 2, 3, 4].map((i) => min + ((max - min) * i) / 4);
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * n));
  const first = series[0]!;
  const last = series.at(-1)!;

  // Callout at the lowest with-Floor value.
  let iMin = 0;
  series.forEach((p, i) => {
    if (Number(p.equity) < Number(series[iMin]!.equity)) iMin = i;
  });
  const mx = x(iMin);
  const my = y(Number(series[iMin]!.equity));
  const bubble = `Lowest ${usd(series[iMin]!.equity)}`;
  // The plot stretches to its box, so labels and markers are HTML placed in percent of the drawing.
  const px = (v: number) => `${((v / W) * 100).toFixed(3)}%`;
  const py = (v: number) => `${((v / H) * 100).toFixed(3)}%`;
  const below = (my - M.t) / ih < 0.15;
  const shift = mx < W * 0.12 ? "0%" : mx > W * 0.88 ? "-100%" : "-50%";

  const label = `${title}: with Limit ${usd(first.equity)} to ${usd(last.equity)}, unhedged ${usd(first.unhedged)} to ${usd(last.unhedged)}, target ${usd(first.floor)}, lowest with Floor ${usd(series[iMin]!.equity)} on ${dateLabel(series[iMin]!.t)}, ${dateLabel(first.t)} to ${dateLabel(last.t)}`;
  const line = { vectorEffect: "non-scaling-stroke" } as const;
  return (
    <figure className="flex h-full min-h-0 flex-1 flex-col">
      <figcaption className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-fg-soft">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-5 rounded-full bg-chart-1" />
          With Limit
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-5 rounded-full bg-chart-5" />
          Unhedged
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="w-5 border-t-2 border-dashed border-fg" />
          Target
        </span>
        <span className="num ml-auto">Value of {usd(first.equity, 0)} start, USD, hourly</span>
      </figcaption>
      <div role="img" aria-label={label} className="relative min-h-0 w-full flex-auto aspect-[900/340] text-[11px] text-fg-soft" style={mono}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
          {yTicks.map((v) => (
            <line key={v} x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth="1" style={line} />
          ))}
          {xTicks.map((i) => (
            <line key={i} x1={x(i)} x2={x(i)} y1={M.t + ih} y2={M.t + ih + 5} stroke="var(--line)" style={line} />
          ))}
          <path d={`${path("equity")} L${x(n)},${M.t + ih} L${M.l},${M.t + ih} Z`} fill="var(--chart-1)" opacity="0.08" />
          <path d={path("floor")} fill="none" stroke="var(--fg)" strokeDasharray="6 5" strokeWidth="1.5" opacity="0.8" style={line} />
          <path d={path("unhedged")} fill="none" stroke="var(--chart-5)" strokeWidth="1.5" strokeLinejoin="round" style={line} />
          <path d={path("equity")} fill="none" stroke="var(--chart-1)" strokeWidth="2.5" strokeLinejoin="round" style={line} />
          {/* Dashed guide at the lowest with-Floor value. */}
          <line x1={mx} x2={mx} y1={M.t} y2={M.t + ih} stroke="var(--fg-soft)" strokeDasharray="3 4" strokeWidth="1" style={line} />
        </svg>
        <div aria-hidden>
          {yTicks.map((v) => (
            <span key={v} className="absolute -translate-y-1/2 whitespace-nowrap" style={{ right: px(M.r + iw + 10), top: py(y(v)) }}>
              {usd(v, 0)}
            </span>
          ))}
          <span className="absolute left-0 top-1/2 -translate-x-1/4 -translate-y-1/2 -rotate-90 whitespace-nowrap">Value (USD)</span>
          {xTicks.map((i) => (
            <span
              key={i}
              className={`absolute whitespace-nowrap ${i === 0 ? "" : i === n ? "-translate-x-full" : "-translate-x-1/2"}`}
              style={{ left: px(x(i)), top: `calc(${py(M.t + ih)} + 8px)` }}
            >
              {dateLabel(series[i]!.t)}
            </span>
          ))}
          <span className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap" style={{ left: px(M.l + iw / 2) }}>
            Date (UTC)
          </span>
          {/* Marker and value callout at the lowest with-Floor value. */}
          <span
            className="absolute h-[11px] w-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[2.5px] border-surface bg-accent box-content"
            style={{ left: px(mx), top: py(my) }}
          />
          <span
            className="absolute whitespace-nowrap rounded-full border border-line bg-raised px-2.5 py-1 text-xs font-semibold text-fg"
            style={{ left: px(mx), top: below ? `calc(${py(my)} + 14px)` : `calc(${py(my)} - 40px)`, transform: `translateX(${shift})` }}
          >
            {bubble}
          </span>
        </div>
      </div>
    </figure>
  );
}
