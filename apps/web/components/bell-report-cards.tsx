import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pill } from "@/components/ui/badge";
import { Stat } from "@/components/ui/stat";
import { signedPct, usd } from "@/lib/client/format";
import type { BellReportCard } from "@/lib/server/bell-reports";
import type { BellAggregate } from "@/lib/server/bell-summary";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" });

export function BellAccuracy({ a }: { a: BellAggregate }) {
  if (a.reports === 0) {
    return (
      <EmptyState title="No Bell reports yet">
        A report is written 5 minutes after each open for every Shield until the bell, comparing the estimate with where the
        stock actually opened.
      </EmptyState>
    );
  }
  return (
    <Card>
      <dl className="grid grid-cols-1 gap-6 sm:grid-cols-3">
        <Stat label="Reports" value={String(a.reports)} />
        <Stat label="Mean estimate error" value={a.meanAbsErrorBp === null ? "—" : `${a.meanAbsErrorBp} bp`} />
        <Stat label="Opened inside the ± band" value={a.hitRate === null ? "—" : `${(Number(a.hitRate) * 100).toFixed(0)}%`} />
      </dl>
    </Card>
  );
}

export function BellReportCards({ cards }: { cards: BellReportCard[] }) {
  if (cards.length === 0) {
    return (
      <EmptyState title="No reports of your own yet">Shield until the bell during a closure to get one.</EmptyState>
    );
  }
  return (
    <ol className="relative space-y-5 border-l border-border pl-6">
      {cards.map((c, i) => {
        const saved = Number(c.savedUsd);
        return (
          <li key={`${c.closeAt}-${i}`} className="relative">
            <span aria-hidden className={`absolute -left-[1.85rem] top-6 h-3 w-3 rounded-full border-2 border-paper ${saved < 0 ? "bg-rose" : "bg-forest"}`} />
            <Card as="article">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="neutral">{c.kind} closure</Pill>
                <p className="label">
                  {day(c.closeAt)} → {day(c.openAt)}
                </p>
              </div>
              <ul className="mt-4 divide-y divide-border">
                {c.legs.map((l) => (
                  <li key={l.symbol} className="py-3 first:pt-0">
                    <p className="headline">{l.symbol}</p>
                    <dl className="mt-2 grid grid-cols-3 gap-2 text-sm">
                      <div>
                        <dt className="label">Estimate</dt>
                        <dd className="num mt-1">
                          {signedPct(l.estGap)}
                          {l.band && <span className="text-ink-soft"> ±{(Number(l.band) * 100).toFixed(1)}%</span>}
                        </dd>
                      </div>
                      <div>
                        <dt className="label">Opened</dt>
                        <dd className="num mt-1">{signedPct(l.realisedGap)}</dd>
                      </div>
                      <div>
                        <dt className="label">Hedge P&amp;L</dt>
                        <dd className="num mt-1">{usd(l.hedgePnl)}</dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 border-t border-border pt-4 sm:grid-cols-3">
                <Stat label="Gap: estimate / actual" value={<span className="text-base sm:text-lg">{usd(c.estGapUsd)} / {usd(c.realGapUsd)}</span>} />
                <Stat label="Costs (fees, funding)" value={<span className="text-base sm:text-lg">{usd(c.costUsd)}</span>} />
                <div className="col-span-2 sm:col-span-1">
                  <Stat label="Net saved by the hedge" value={<span className={saved < 0 ? "text-rose" : undefined}>{usd(c.savedUsd)}</span>} />
                </div>
              </dl>
            </Card>
          </li>
        );
      })}
    </ol>
  );
}
