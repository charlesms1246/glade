import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { SectionLabel } from "@/components/ui/section-label";
import { Stat } from "@/components/ui/stat";
import { usd } from "@/lib/client/format";
import d30 from "../../../../docs/evidence/replay-NVDA-30d-f0.85.json";
import d90 from "../../../../docs/evidence/replay-NVDA-90d-f0.85.json";
import { ReplayChart } from "./replay-chart";

type Replay = typeof d90;

function Panel({ data, title, n, id }: { data: Replay; title: string; n: number; id: string }) {
  const r = data.summary.result;
  return (
    <Card as="section" aria-labelledby={id} className="sm:p-8">
      <SectionLabel n={n}>NVDA · replay</SectionLabel>
      <h2 id={id} className="title mt-2">
        {title}
      </h2>
      <p className="mt-2 text-sm text-ink-soft">
        {data.summary.window.from.slice(0, 10)} → {data.summary.window.to.slice(0, 10)} · {data.summary.window.hours} hourly steps ·
        target {Number(data.summary.params.floorPct) * 100}% of {usd(data.summary.params.start)}
      </p>
      <div className="mt-6">
        <ReplayChart series={data.series} title={title} />
      </div>
      <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6 border-t border-border pt-6 lg:grid-cols-4">
        <Stat label="Lowest, with Floor" value={usd(r.minEquity)} />
        <Stat label="Lowest, unhedged" value={usd(r.minUnhedged)} />
        <Stat label="Final, with Floor" value={usd(r.finalEquity)} />
        <Stat label="Final, unhedged" value={usd(r.finalUnhedged)} />
        <Stat label="Hedge trades" value={String(r.trades)} />
        <Stat label="Fees (estimated)" value={usd(r.feesUsd)} />
        <Stat label="Funding received" value={usd(r.fundingNetUsd)} />
        <Stat label="Hours below target" value={String(r.floorBreaches)} />
      </dl>
    </Card>
  );
}

export default function ReplayPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-12">
      <PageHeader
        label="Replay · Floor on real prices"
        title={
          <>
            Floor, replayed on <em>real prices</em>
          </>
        }
        description="The same engine that runs Floor, stepped hour by hour over True Markets price history for NVDA, hedging with the NVDA perpetual. Fees are estimated at 4.5 bp per trade; funding uses the perp's recorded hourly rates. The target can be breached between hourly rebalances when prices gap. Past results are not a prediction."
      />
      <Panel data={d90} title="Last 90 days" n={1} id="r90" />
      <Panel data={d30} title="Last 30 days" n={2} id="r30" />
    </div>
  );
}
