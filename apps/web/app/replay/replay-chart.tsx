import { usd } from "@/lib/client/format";

export interface ReplayPoint {
  t: string;
  equity: string;
  unhedged: string;
  floor: string;
}

const W = 900;
const H = 300;
const M = { l: 56, r: 12, t: 12, b: 28 };

const dateLabel = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Replay chart: with-Floor equity, unhedged value and the dashed target line, with labelled axes. Server-renderable. */
export function ReplayChart({ series, title }: { series: readonly ReplayPoint[]; title: string }) {
  const ys = series.flatMap((p) => [Number(p.equity), Number(p.unhedged), Number(p.floor)]);
  const lo = Math.min(...ys);
  const hi = Math.max(...ys);
  const pad = (hi - lo) * 0.06 || 1;
  const min = lo - pad;
  const max = hi + pad;
  const iw = W - M.l - M.r;
  const ih = H - M.t - M.b;
  const n = Math.max(series.length - 1, 1);
  const x = (i: number) => M.l + (i / n) * iw;
  const y = (v: number) => M.t + ih - ((v - min) / (max - min)) * ih;
  const path = (k: "equity" | "unhedged" | "floor") => series.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(Number(p[k])).toFixed(1)}`).join("");
  const yTicks = [0, 1, 2, 3].map((i) => min + ((max - min) * i) / 3);
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * n));
  const first = series[0]!;
  const last = series.at(-1)!;
  const label = `${title}: with Floor ${usd(first.equity)} to ${usd(last.equity)}, unhedged ${usd(first.unhedged)} to ${usd(last.unhedged)}, target ${usd(first.floor)}, ${dateLabel(first.t)} to ${dateLabel(last.t)}`;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={M.l} x2={W - M.r} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth="1" />
            <text x={M.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--ink-soft)" style={{ fontFamily: "var(--font-geist-mono)" }}>
              {usd(v, 0)}
            </text>
          </g>
        ))}
        {xTicks.map((i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === n ? "end" : "middle"} fontSize="11" fill="var(--ink-soft)" style={{ fontFamily: "var(--font-geist-mono)" }}>
            {dateLabel(series[i]!.t)}
          </text>
        ))}
        <path d={`${path("equity")} L${x(n)},${M.t + ih} L${M.l},${M.t + ih} Z`} fill="var(--chart-1)" opacity="0.08" />
        <path d={path("floor")} fill="none" stroke="var(--rose)" strokeDasharray="6 5" strokeWidth="1.75" />
        <path d={path("unhedged")} fill="none" stroke="var(--chart-5)" strokeOpacity="0.6" strokeWidth="1.5" strokeLinejoin="round" />
        <path d={path("equity")} fill="none" stroke="var(--chart-1)" strokeWidth="2.5" strokeLinejoin="round" />
      </svg>
      <figcaption className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-2"><span aria-hidden className="h-0.5 w-5 bg-chart-1" />With Floor</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden className="h-0.5 w-5 bg-chart-5/60" />Unhedged</span>
        <span className="inline-flex items-center gap-2"><span aria-hidden className="w-5 border-t-2 border-dashed border-rose" />Target</span>
        <span className="num ml-auto">Value of {usd(first.equity, 0)} start, USD, hourly</span>
      </figcaption>
    </figure>
  );
}
