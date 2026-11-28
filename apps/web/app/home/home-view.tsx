"use client";

import Link from "next/link";

import { DistributionBar } from "@/components/charts/distribution-bar";
import { EquityChart } from "@/components/equity-chart";
import { ExposureGauge } from "@/components/exposure-gauge";
import { TickerChip } from "@/components/ticker-chip";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ModeBadge } from "@/components/ui/badge";
import { SectionLabel } from "@/components/ui/section-label";
import { Skeleton } from "@/components/ui/skeleton";
import { Stat } from "@/components/ui/stat";
import { isNeg, qty, signedUsd, usd } from "@/lib/client/format";
import { usePoll } from "@/lib/client/use-poll";
import type { PortfolioView } from "@/lib/server/portfolio";

export function HomeView() {
  const { data: pf, error } = usePoll<PortfolioView>("/api/portfolio");
  if (!pf) {
    return error ? (
      <p role="alert" className="rounded-2xl bg-sand p-6 text-rose">
        Could not load your portfolio: {error} It retries every few seconds.
      </p>
    ) : (
      <div className="space-y-6" aria-busy="true" aria-label="Loading your portfolio">
        <Skeleton className="h-24 w-full max-w-sm" />
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-72 lg:col-span-2" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }
  const notFunded = pf.holdings.length === 0 && Number(pf.equityUsd) === 0;
  const hasStocks = pf.holdings.length > 0;
  const hedged = Number(pf.exposure.shielded) + Number(pf.exposure.floored);
  const slices = [
    ...pf.holdings.map((h) => ({ label: h.symbol, value: Number(h.valueUsd) })),
    { label: "Paper cash", value: Number(pf.cashUsd) },
  ];

  return (
    <div className="space-y-8">
      {notFunded && (
        <Card tone="sunken" role="status">
          <p className="text-sm">
            Your paper account is still being set up.{" "}
            <Link href="/onboarding" className="font-medium text-forest underline">
              Check its status
            </Link>
            .
          </p>
        </Card>
      )}

      <section aria-label="Totals" className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <Stat label="Total equity" size="lg" value={usd(pf.equityUsd)} note="Cash, stocks, and hedge margin with its P&L" />
        <div className="flex flex-wrap gap-x-10 gap-y-3">
          <Stat label="Stocks" value={usd(pf.stockValueUsd)} note="At the latest price" />
          <Stat label="Paper cash" value={usd(pf.cashUsd)} note="Simulated USDC, free to use" />
        </div>
        <Button href="/buy" size="lg">
          Buy a stock
        </Button>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card as="section" aria-labelledby="equity-h" className="lg:col-span-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="equity-h" className="headline">
              Equity
            </h2>
            <SectionLabel>Floor target dashed when set</SectionLabel>
          </div>
          <div className="mt-4">
            <EquityChart />
          </div>
        </Card>

        <Card as="section" aria-labelledby="protect-h" className="flex flex-col">
          <h2 id="protect-h" className="headline">
            Protection
          </h2>
          {hasStocks ? (
            <>
              <div className="mt-4">
                <ExposureGauge exposure={pf.exposure} />
              </div>
              <p className="mt-4 text-xs text-ink-soft">
                Shielded: hedged by a Shield or Bell you approved. Floored: hedged by your Floor mandate (target, not a guarantee).
                Exposed: moves fully with the stock.
              </p>
              <div className="mt-auto flex flex-wrap gap-2 pt-5">
                <Button href="/shield" size="sm">
                  {hedged > 1.0001 ? "Review Shield" : "Open Shield"}
                </Button>
                <Button href="/floor" variant="secondary" size="sm">
                  Floor
                </Button>
                <Button href="/bell" variant="secondary" size="sm">
                  Bell
                </Button>
              </div>
            </>
          ) : (
            <p className="mt-4 text-sm text-ink-soft">Nothing to protect yet. Once you hold a stock, this shows how much of it is hedged.</p>
          )}
        </Card>
      </div>

      {hasStocks && (
        <Card as="section" aria-labelledby="alloc-h">
          <h2 id="alloc-h" className="headline mb-4">
            Allocation
          </h2>
          <DistributionBar slices={slices} />
        </Card>
      )}

      <section aria-labelledby="holdings-h">
        <div className="flex items-baseline justify-between">
          <h2 id="holdings-h" className="headline">
            Holdings
          </h2>
          {hasStocks && (
            <Button href="/buy" variant="ghost" size="sm">
              Buy
            </Button>
          )}
        </div>
        {!hasStocks ? (
          <div className="mt-4">
            <EmptyState
              title="No stocks yet"
              action={
                <Button href="/buy" size="lg">
                  Buy your first stock
                </Button>
              }
            >
              Tokenized US stocks trade around the clock here, at live prices, with paper cash.
            </EmptyState>
          </div>
        ) : (
          <Card padded={false} className="mt-4">
            <ul className="divide-y divide-border">
              {pf.holdings.map((h) => {
                const total = h.tokens.reduce((a, t) => a + Number(t.qty), 0);
                const pos = pf.positions.find((p) => p.symbol === h.symbol);
                return (
                  <li key={h.symbol} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
                    <TickerChip symbol={h.symbol} />
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{h.symbol}</p>
                      <p className="num truncate text-xs text-ink-soft">
                        {qty(total)} {h.tokens.length > 1 ? "tokens" : "token"}
                        {h.tokens[0]?.priceUsd ? ` @ ${usd(h.tokens[0].priceUsd)}` : ""}
                      </p>
                    </div>
                    {pos ? <ModeBadge mode={pos.mode} /> : <span className="text-xs text-ink-soft">Not hedged</span>}
                    <p className="num w-24 text-right text-sm sm:w-28">{usd(h.valueUsd)}</p>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>

      <section aria-labelledby="hedges-h">
        <h2 id="hedges-h" className="headline">
          Active hedges
        </h2>
        {pf.positions.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title="No hedges open"
              action={
                hasStocks ? (
                  <Button href="/shield" variant="secondary">
                    Set up a Shield
                  </Button>
                ) : undefined
              }
            >
              A hedge is a short perp that offsets part of a stock&apos;s moves. Margin, fees and funding are shown before you approve.
            </EmptyState>
          </div>
        ) : (
          <Card padded={false} className="mt-4">
            <ul className="divide-y divide-border">
              {pf.positions.map((p) => (
                <li key={p.assetId} className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 sm:px-5">
                  <div className="flex items-center gap-3">
                    <TickerChip symbol={p.symbol} />
                    <div>
                      <p className="font-medium">
                        {p.symbol} <span className="text-xs font-normal text-ink-soft">short perp</span>
                      </p>
                      <p className="num text-xs text-ink-soft">
                        {qty(p.size)} short · {usd(p.notionalUsd)} notional
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-3">
                    <ModeBadge mode={p.mode} />
                    <p className={`num w-20 text-right text-sm ${isNeg(p.unrealizedPnlUsd) ? "text-rose" : ""}`}>
                      {p.unrealizedPnlUsd ? signedUsd(p.unrealizedPnlUsd) : "—"}
                    </p>
                  </div>
                  <p className="num col-span-2 text-xs text-ink-soft">
                    Liquidation estimate {p.liquidationPrice ? usd(p.liquidationPrice) : "—"}
                    {p.leverage ? ` · ${p.leverage}× isolated` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>
    </div>
  );
}
