import { SectionLabel } from "@/components/ui/section-label";
import { pct, qty, signedUsd, usd } from "@/lib/client/format";
import type { ShieldPlan } from "@/lib/server/shield";

/** Plan receipt: hedged before/after, legs, costs and the scenario mini-table. */
export function ShieldPlanView({ plan }: { plan: ShieldPlan }) {
  const t = plan.totals;
  return (
    <div className="space-y-6">
      <p className="text-sm">
        Already hedged <span className="num font-medium">{pct(plan.hedgedBefore)}</span>{" "}
        <span aria-hidden>→</span>
        <span className="sr-only">, after this</span> <span className="num font-medium">{pct(plan.hedgedAfter)}</span>
        <span className="text-ink-soft"> of your stock value (adjusted for each stock&apos;s beta). Existing shorts count; only the gap is added.</span>
      </p>

      <div>
        <SectionLabel className="mb-2">Legs</SectionLabel>
        <ul className="divide-y divide-border rounded-xl border border-border">
          {plan.rows.map((r) => (
            <li key={r.symbol} className={`p-4 ${r.rejected ? "text-ink-soft" : ""}`}>
              <div className={`flex flex-wrap items-baseline justify-between gap-2 ${r.rejected ? "line-through" : ""}`}>
                <span className="font-medium">
                  {r.symbol} <span className="num text-sm font-normal text-ink-soft">{usd(r.valueUsd)}</span>
                </span>
                <span className="text-sm">
                  Short {r.perpSymbol} perp
                  {r.method === "index" && (
                    <span className="ml-1 text-xs text-ink-soft">(index, β {r.beta}{r.lowConfidence ? ", low confidence" : ""})</span>
                  )}
                </span>
              </div>
              <dl className="num mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
                <div>
                  <dt className="font-sans text-ink-soft">Short size</dt>
                  <dd>{qty(r.qty)}</dd>
                </div>
                <div>
                  <dt className="font-sans text-ink-soft">Notional</dt>
                  <dd>{usd(r.notionalUsd)}</dd>
                </div>
                <div>
                  <dt className="font-sans text-ink-soft">Margin</dt>
                  <dd>{usd(r.marginUsd)}</dd>
                </div>
                <div>
                  <dt className="font-sans text-ink-soft">Liquidation (estimate)</dt>
                  <dd>{usd(r.liquidationEstimate)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </div>
      {plan.unhedgeable.length > 0 && <p className="text-sm text-ink-soft">No perp available for: {plan.unhedgeable.join(", ")}.</p>}

      <div className="rounded-xl bg-sand p-4 sm:p-5">
        <SectionLabel>Costs</SectionLabel>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-ink-soft">Trading fees</dt>
            <dd className="num">{usd(t.feesUsd, 4)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Funding per day</dt>
            <dd className="num">{signedUsd(t.fundingPerDayUsd, 4)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Margin set aside</dt>
            <dd className="num">{usd(t.marginUsd)}</dd>
          </div>
          <div>
            <dt className="text-ink-soft">Leverage</dt>
            <dd className="num">{plan.leverage}×</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">
          Fees are {plan.kind === "bell" ? "for opening and for the automatic unwind" : "for opening; closing costs about the same"}.
          Funding is an estimate at the current hourly rate and can change every hour; a positive amount means you receive it.
          Margin comes back when the hedge closes, plus or minus its P&amp;L. Margin plus a 10% buffer ({usd(t.requiredUsdc)}) must be
          free in paper cash ({usd(plan.cashUsd)}). Per-order limit: {usd(plan.maxOrderUsd)}.
        </p>
      </div>
      {plan.rows.some((r) => r.method === "index") && (
        <p className="text-xs text-ink-soft">
          An index hedge uses a market-wide perp because the stock has no perp of its own. It follows the market, not the stock
          exactly, so the hedge can gain or lose differently from the stock.
        </p>
      )}

      <div>
        <SectionLabel className="mb-2">If the stocks move (estimate)</SectionLabel>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-ink-soft">
              <tr>
                <th scope="col" className="px-3 py-2 font-normal">Move</th>
                <th scope="col" className="px-3 py-2 text-right font-normal">Stocks</th>
                <th scope="col" className="px-3 py-2 text-right font-normal">Hedge</th>
                <th scope="col" className="px-3 py-2 text-right font-normal">Net</th>
              </tr>
            </thead>
            <tbody>
              {plan.scenarios.map((s) => (
                <tr key={s.shock} className="border-t border-border">
                  <th scope="row" className="num px-3 py-2 text-left font-medium">{Number(s.shock) > 0 ? "+" : ""}{pct(s.shock)}</th>
                  <td className="num px-3 py-2 text-right">{signedUsd(s.spotUsd)}</td>
                  <td className="num px-3 py-2 text-right">{signedUsd(s.hedgeUsd)}</td>
                  <td className={`num px-3 py-2 text-right font-medium ${Number(s.netUsd) < 0 ? "text-rose" : "text-forest"}`}>{signedUsd(s.netUsd)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {plan.reasons.length > 0 && (
        <ul className="space-y-1 text-sm text-rose" role="alert">
          {plan.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
