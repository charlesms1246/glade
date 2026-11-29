import { WarnIcon } from "@/components/fill-status";
import { TickerChip } from "@/components/ticker-chip";
import { pct, qty, signedUsd, usd } from "@/lib/client/format";
import type { ShieldPlan } from "@/lib/server/shield";

const card = "rounded-2xl border border-border bg-surface text-fg";

/** Round link mark between the "You hold" and "You short" cards. */
function LinkMark() {
  return (
    <div aria-hidden className="relative z-10 -my-5 flex justify-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full border-4 border-raised bg-raised text-fg-soft">
        <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
          <path d="M5 3v10M5 13l-2.5-2.5M5 13l2.5-2.5M11 13V3M11 3 8.5 5.5M11 3l2.5 2.5" />
        </svg>
      </span>
    </div>
  );
}

/** Plan receipt: you hold / you short cards, scenario mini-table and the cost receipt. */
export function ShieldPlanView({ plan }: { plan: ShieldPlan }) {
  const t = plan.totals;
  const symbols = [...new Set(plan.rows.map((r) => r.symbol))];
  const live = plan.rows.filter((r) => !r.rejected);
  const liqs = live.map((r) => ({ perp: r.perpSymbol, liq: r.liquidationEstimate }));
  return (
    <div className="space-y-4">
      <div>
        <section aria-label="You hold" className={`${card} p-5`}>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold">You hold</h3>
            <p className="num text-xs text-fg-soft">
              Hedged now <span className="text-fg">{pct(plan.hedgedBefore)}</span>
            </p>
          </div>
          <div className="mt-3 flex items-end justify-between gap-4">
            <p className="hero-num text-4xl">{usd(t.valueUsd)}</p>
            <div className="flex -space-x-2">
              {symbols.slice(0, 4).map((s) => (
                <TickerChip key={s} symbol={s} className="h-9 w-9 border-2 border-surface text-[10px]" />
              ))}
            </div>
          </div>
          <p className="mt-2 text-xs text-fg-soft">{symbols.join(", ")}</p>
        </section>

        <LinkMark />

        <section aria-label="You short" className={`${card} p-5`}>
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="text-sm font-semibold">You short</h3>
            <p className="num text-xs text-fg-soft">
              Hedged after <span className="text-accent-ink">{pct(plan.hedgedAfter)}</span>
            </p>
          </div>
          <div className="mt-3 flex items-end justify-between gap-4">
            <p className="hero-num text-4xl">{usd(t.notionalUsd)}</p>
            <p className="num text-right text-xs text-fg-soft">
              Margin
              <span className="block text-sm text-fg">{usd(t.marginUsd)}</span>
            </p>
          </div>
          <ul className="mt-4 divide-y divide-border border-t border-border">
            {plan.rows.map((r) => (
              <li key={r.symbol} className={`py-3 ${r.rejected ? "text-fg-soft" : ""}`}>
                <div className={`flex flex-wrap items-center justify-between gap-2 ${r.rejected ? "line-through" : ""}`}>
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <TickerChip symbol={r.perpSymbol} className="h-7 w-7 text-[9px]" />
                    Short {r.perpSymbol} perp
                    <span className="num text-xs font-normal text-fg-soft">for {r.symbol}</span>
                  </span>
                  <span className="num text-sm">{usd(r.notionalUsd)}</span>
                </div>
                {r.method === "index" && (
                  <p className="mt-1 text-xs text-fg-soft">
                    Index hedge, β {r.beta}
                    {r.lowConfidence ? ", low confidence" : ""}
                  </p>
                )}
                <dl className="num mt-2 grid grid-cols-3 gap-x-4 text-xs">
                  <div>
                    <dt className="text-[11px] font-sans text-fg-soft">Short size</dt>
                    <dd>{qty(r.qty)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-sans text-fg-soft">Margin</dt>
                    <dd>{usd(r.marginUsd)}</dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-sans text-fg-soft">Liq. (estimate)</dt>
                    <dd>{usd(r.liquidationEstimate)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {plan.unhedgeable.length > 0 && <p className="text-xs opacity-70">No perp available for: {plan.unhedgeable.join(", ")}.</p>}

      <section aria-labelledby="scen-h" className={`${card} px-5 py-4`}>
        <h3 id="scen-h" className="text-sm font-semibold">If the stocks move (estimate)</h3>
        <table className="mt-2 w-full text-sm">
          <thead className="text-left text-xs text-fg-soft">
            <tr>
              <th scope="col" className="py-1.5 font-normal">Move</th>
              <th scope="col" className="py-1.5 text-right font-normal">Stocks</th>
              <th scope="col" className="py-1.5 text-right font-normal">Hedge</th>
              <th scope="col" className="py-1.5 text-right font-normal">Net</th>
            </tr>
          </thead>
          <tbody>
            {plan.scenarios.map((s) => (
              <tr key={s.shock} className="border-t border-border">
                <th scope="row" className="num py-2 text-left font-medium">
                  {Number(s.shock) > 0 ? "+" : Number(s.shock) < 0 ? "−" : ""}
                  {pct(Math.abs(Number(s.shock)))}
                </th>
                <td className="num py-2 text-right">{signedUsd(s.spotUsd)}</td>
                <td className="num py-2 text-right">{signedUsd(s.hedgeUsd)}</td>
                <td className={`num py-2 text-right font-semibold ${Number(s.netUsd) < 0 ? "text-alert" : "text-accent-ink"}`}>{signedUsd(s.netUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section aria-labelledby="costs-h" className="rounded-2xl border border-dashed border-current/30 px-5 py-4">
        <h3 id="costs-h" className="text-sm font-semibold">Costs</h3>
        <dl className="num mt-3 space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="font-sans opacity-70">Trading fees</dt>
            <dd>{usd(t.feesUsd, 4)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-sans opacity-70">Funding per day (estimate)</dt>
            <dd>{signedUsd(t.fundingPerDayUsd, 4)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-sans opacity-70">Margin set aside</dt>
            <dd>{usd(t.marginUsd)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-sans opacity-70">Leverage</dt>
            <dd>{plan.leverage}×</dd>
          </div>
          {liqs.map((l) => (
            <div key={l.perp} className="flex justify-between gap-4">
              <dt className="font-sans opacity-70">Liquidation, {l.perp} (estimate)</dt>
              <dd>{usd(l.liq)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-4 border-t border-dashed border-current/30 pt-2">
            <dt className="font-sans opacity-70">Free cash needed (margin + 10%)</dt>
            <dd>
              {usd(t.requiredUsdc)} <span className="opacity-70">of {usd(plan.cashUsd)}</span>
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-sans opacity-70">Per-order limit</dt>
            <dd>{usd(plan.maxOrderUsd)}</dd>
          </div>
        </dl>
      </section>

      {plan.reasons.length > 0 && (
        <ul className={`${card} space-y-1.5 border-dashed !border-fg/50 px-4 py-3 text-sm font-medium`} role="alert">
          {plan.reasons.map((r) => (
            <li key={r} className="flex gap-2">
              <WarnIcon className="mt-0.5 h-4 w-4" />
              {r}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
