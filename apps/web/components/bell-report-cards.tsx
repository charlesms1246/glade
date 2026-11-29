import { EmptyState } from "@/components/ui/empty-state";
import { Pill } from "@/components/ui/badge";
import { isNeg, signedPct, usd } from "@/lib/client/format";
import type { BellReportCard } from "@/lib/server/bell-reports";
import type { BellAggregate } from "@/lib/server/bell-summary";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" });

/**
 * Track-record figures, for placing inside a tile. `layout="stack"` lists them as rows (narrow tile),
 * `"row"` puts them side by side (full-width tile).
 */
export function BellAccuracy({ a, layout = "stack" }: { a: BellAggregate; layout?: "stack" | "row" }) {
  if (a.reports === 0) {
    return <EmptyState title="No Overnight reports yet" />;
  }
  const items = [
    ["Reports", String(a.reports)],
    ["Mean estimate error", a.meanAbsErrorBp === null ? "—" : `${a.meanAbsErrorBp} bp`],
    ["Opened inside the ± band", a.hitRate === null ? "—" : `${(Number(a.hitRate) * 100).toFixed(0)}%`],
  ] as const;
  if (layout === "row") {
    return (
      <dl className="grid grid-cols-3 gap-4">
        {items.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-raised p-5">
            <dt className="label">{label}</dt>
            <dd className="hero-num mt-3 text-4xl">{value}</dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <dl className="divide-y divide-border">
      {items.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 py-4 first:pt-0 last:pb-0">
          <dt className="text-sm text-fg-soft">{label}</dt>
          <dd className="hero-num text-4xl">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Timeline of the signed-in user's Bell reports, newest first, for placing inside a full-width tile. */
export function BellReportCards({ cards }: { cards: BellReportCard[] }) {
  if (cards.length === 0) {
    return <EmptyState title="No reports of your own yet" />;
  }
  return (
    <ol className="relative space-y-4 border-l border-dashed border-border pl-8">
      {cards.map((c, i) => {
        const lost = isNeg(c.savedUsd);
        return (
          <li key={`${c.closeAt}-${i}`} className="relative">
            {/* Timeline node: solid lime when the hedge saved money, an outlined ring when it cost money. */}
            <span
              aria-hidden
              className={`absolute -left-[2.45rem] top-6 h-3.5 w-3.5 rounded-full border-2 ${lost ? "border-fg bg-surface" : "border-accent-ink bg-accent"}`}
            />
            <article className="grid grid-cols-[11rem_1fr_15rem] gap-6 rounded-2xl border border-border bg-bg p-5">
              <div>
                <Pill tone="neutral">{c.kind} closure</Pill>
                <p className="num mt-3 text-sm">
                  {day(c.closeAt)} <span aria-hidden>→</span>
                  <span className="sr-only"> to </span> {day(c.openAt)}
                </p>
              </div>

              <table className="w-full text-sm">
                <caption className="sr-only">Estimate and actual open by symbol</caption>
                <thead>
                  <tr className="text-left">
                    <th scope="col" className="label pb-2 font-medium">Symbol</th>
                    <th scope="col" className="label pb-2 text-right font-medium">Estimate</th>
                    <th scope="col" className="label pb-2 text-right font-medium">Opened</th>
                    <th scope="col" className="label pb-2 text-right font-medium">Hedge P&amp;L</th>
                  </tr>
                </thead>
                <tbody>
                  {c.legs.map((l) => (
                    <tr key={l.symbol} className="border-t border-border">
                      <td className="py-2 font-medium">{l.symbol}</td>
                      <td className="num py-2 text-right">
                        {signedPct(l.estGap)}
                        {l.band && <span className="text-fg-soft"> ±{(Number(l.band) * 100).toFixed(1)}%</span>}
                      </td>
                      <td className="num py-2 text-right">{signedPct(l.realisedGap)}</td>
                      <td className="num py-2 text-right">{usd(l.hedgePnl)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <dl className="space-y-2 border-l border-border pl-6 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-soft">Gap: estimate / actual</dt>
                  <dd className="num text-right">
                    {usd(c.estGapUsd)} / {usd(c.realGapUsd)}
                  </dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-fg-soft">Costs (fees, funding)</dt>
                  <dd className="num">{usd(c.costUsd)}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3 border-t border-border pt-2">
                  <dt className="text-fg-soft">Net saved by the hedge</dt>
                  <dd className={`hero-num text-2xl ${lost ? "text-alert" : "text-accent-ink"}`}>{usd(c.savedUsd)}</dd>
                </div>
              </dl>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
