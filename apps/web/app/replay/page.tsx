import { Bento, Tile } from "@/components/ui/bento";
import { Stat } from "@/components/ui/stat";
import { usd } from "@/lib/client/format";
import d30 from "../../../../docs/evidence/replay-NVDA-30d-f0.85.json";
import d90 from "../../../../docs/evidence/replay-NVDA-90d-f0.85.json";
import { ReplayChart } from "./replay-chart";

type Replay = typeof d90;

const windows = [
  { data: d90, title: "Last 90 days", id: "r90", tab: "90 days" },
  { data: d30, title: "Last 30 days", id: "r30", tab: "30 days" },
] as const;

/** Two figures side by side in one tile: with Floor and unhedged. */
function PairTile({ label, floor, unhedged }: { label: string; floor: string; unhedged: string }) {
  return (
    <Tile col={4} className="justify-between gap-6">
      <h3 className="text-sm font-medium text-fg-soft">{label}</h3>
      <dl className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="inline-flex items-center gap-2 text-sm">
            <span aria-hidden className="h-2 w-2 rounded-full bg-chart-1" />
            With Limit
          </dt>
          <dd className="hero-num text-4xl">{usd(floor)}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t border-border pt-4">
          <dt className="inline-flex items-center gap-2 text-sm text-fg-soft">
            <span aria-hidden className="h-2 w-2 rounded-full bg-chart-5" />
            Unhedged
          </dt>
          <dd className="hero-num text-2xl text-fg-soft">{usd(unhedged)}</dd>
        </div>
      </dl>
    </Tile>
  );
}

function Window({ data, title, id }: { data: Replay; title: string; id: string }) {
  const r = data.summary.result;
  return (
    <>
      <Tile as="section" col={8} row={2} aria-labelledby={id} id={`${id}-tile`} className="scroll-mt-10 gap-6 p-8">
        <div className="flex items-baseline justify-between gap-6">
          <h2 id={id} className="headline">
            NVDA · {title}
          </h2>
          <p className="num text-xs text-fg-soft">
            {data.summary.window.from.slice(0, 10)} → {data.summary.window.to.slice(0, 10)} · {data.summary.window.hours} hourly steps ·
            target {Number(data.summary.params.floorPct) * 100}% of {usd(data.summary.params.start)}
          </p>
        </div>
        <ReplayChart series={data.series} title={title} />
      </Tile>
      <PairTile label="Lowest value" floor={r.minEquity} unhedged={r.minUnhedged} />
      <PairTile label="Final value" floor={r.finalEquity} unhedged={r.finalUnhedged} />
      <Tile col={3} tone="sunken">
        <Stat label="Hedge trades" value={String(r.trades)} />
      </Tile>
      <Tile col={3} tone="sunken">
        <Stat label="Fees (estimated)" value={usd(r.feesUsd)} />
      </Tile>
      <Tile col={3} tone="sunken">
        <Stat label="Funding received" value={usd(r.fundingNetUsd)} />
      </Tile>
      <Tile col={3} tone="sunken">
        <Stat label="Hours below target" value={String(r.floorBreaches)} />
      </Tile>
    </>
  );
}

export default function ReplayPage() {
  const r = d90.summary.result;
  const vsUnhedged = Number(r.minEquity) - Number(r.minUnhedged);
  return (
    <div className="p-3.5">
      <Bento>
        <Tile col={8} className="justify-between gap-8 p-9">
          <h1 className="display-lg">
            Limit, replayed on <em>real prices</em>
          </h1>
          <nav aria-label="Replay window" className="inline-flex self-start rounded-full border border-border bg-raised p-1">
            {windows.map((w) => (
              <a key={w.id} href={`#${w.id}-tile`} className="rounded-full px-5 py-2 text-sm font-medium text-fg-soft transition-colors hover:bg-surface hover:text-fg">
                {w.tab}
              </a>
            ))}
          </nav>
        </Tile>

        <Tile col={4} className="justify-between gap-6 p-8">
          <p className="text-sm text-fg-soft">Lowest value with Limit, last 90 days</p>
          <div>
            <p className="hero-num text-6xl">{usd(r.minEquity)}</p>
            <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-fg-soft">
              <span className="num inline-flex items-center rounded-full bg-accent px-2.5 py-1 text-xs font-medium text-on-accent">
                {vsUnhedged >= 0 ? "+" : "−"}
                {usd(Math.abs(vsUnhedged))}
              </span>
              vs {usd(r.minUnhedged)} unhedged
            </p>
          </div>
        </Tile>

        {windows.map((w) => (
          <Window key={w.id} data={w.data} title={w.title} id={w.id} />
        ))}
      </Bento>
    </div>
  );
}
