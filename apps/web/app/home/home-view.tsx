"use client";

import Link from "next/link";

import { DistributionBar } from "@/components/charts/distribution-bar";
import { EquityChart } from "@/components/equity-chart";
import { ExposureGauge } from "@/components/exposure-gauge";
import { TickerChip } from "@/components/ticker-chip";
import { ModeBadge } from "@/components/ui/badge";
import { Bento, Tile } from "@/components/ui/bento";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Delta, Stat } from "@/components/ui/stat";
import { isNeg, pct, qty, signedUsd, usd } from "@/lib/client/format";
import { usePoll } from "@/lib/client/use-poll";
import type { PortfolioView } from "@/lib/server/portfolio";

const actions = [
  { href: "/buy", name: "Buy" },
  { href: "/shield", name: "Hedge" },
  { href: "/floor", name: "Limit" },
  { href: "/bell", name: "Overnight" },
] as const;

function Arrow({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M4 12 12 4M6 4h6v6" />
    </svg>
  );
}

export function HomeView() {
  const { data: pf, error } = usePoll<PortfolioView>("/api/portfolio");
  if (!pf) {
    return error ? (
      <Tile col={12} tone="sunken" role="alert" className="text-alert">
        Could not load your portfolio: {error}
      </Tile>
    ) : (
      <Bento aria-busy="true" aria-label="Loading your portfolio">
        <Skeleton className="col-span-8 row-span-2 h-[26rem] rounded-3xl" />
        <Skeleton className="col-span-4 h-[12.5rem] rounded-3xl" />
        <Skeleton className="col-span-4 h-[12.5rem] rounded-3xl" />
        <Skeleton className="col-span-4 h-72 rounded-3xl" />
        <Skeleton className="col-span-8 h-72 rounded-3xl" />
      </Bento>
    );
  }
  const notFunded = pf.holdings.length === 0 && Number(pf.equityUsd) === 0;
  const hasStocks = pf.holdings.length > 0;
  const hedged = Number(pf.exposure.shielded) + Number(pf.exposure.floored);
  const stockTotal = Number(pf.stockValueUsd);
  // Whatever equity is neither stock nor cash sits in hedges (margin plus open P&L), so the bar adds up to equity.
  const inHedges = Number(pf.equityUsd) - stockTotal - Number(pf.cashUsd);
  const slices = [
    ...pf.holdings.map((h) => ({ label: h.symbol, value: Number(h.valueUsd) })),
    ...(inHedges > 0.005 ? [{ label: "Hedge margin", value: inHedges }] : []),
    { label: "Paper cash", value: Number(pf.cashUsd) },
  ];

  return (
    <Bento>
      {notFunded && (
        <Tile col={12} tone="sunken" role="status" className="py-5">
          <p className="text-sm">
            Paper account still being set up.{" "}
            <Link href="/onboarding" className="font-medium underline underline-offset-4">
              Check status
            </Link>
          </p>
        </Tile>
      )}

      <Tile as="section" aria-labelledby="equity-h" col={8} row={2} className="p-8">
        <h2 id="equity-h" className="sr-only">
          Equity
        </h2>
        <EquityChart
          liveEquityUsd={pf.equityUsd}
          head={(delta) => (
            <div>
              <p className="label">Total equity</p>
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="hero-num text-7xl">{usd(pf.equityUsd)}</span>
                {delta && <Delta value={delta} />}
              </p>
            </div>
          )}
        />
      </Tile>

      <Tile col={4}>
        <Stat label="Stocks" value={usd(pf.stockValueUsd)} className="flex h-full flex-col justify-between" />
      </Tile>
      <Tile col={4}>
        <Stat label="Paper cash" value={usd(pf.cashUsd)} className="flex h-full flex-col justify-between" />
      </Tile>

      <Tile as="section" aria-labelledby="protect-h" col={4} row={2}>
        <h2 id="protect-h" className="headline">
          Protection
        </h2>
        {hasStocks ? (
          <>
            <div className="mt-6">
              <ExposureGauge exposure={pf.exposure} />
            </div>
            <Button href="/shield" className="mt-auto self-start" size="md">
              {hedged > 1.0001 ? "Review hedges" : "Open Hedge"}
            </Button>
          </>
        ) : (
          <p className="mt-4 text-sm text-fg-soft">Nothing to protect yet.</p>
        )}
      </Tile>

      <Tile as="section" aria-labelledby="alloc-h" col={8}>
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="alloc-h" className="headline">
            Allocation
          </h2>
          <p className="num text-xs text-fg-soft">{usd(pf.equityUsd)}</p>
        </div>
        {hasStocks ? (
          <DistributionBar slices={slices} format={(v) => usd(v)} className="mt-6" />
        ) : (
          <p className="mt-4 text-sm text-fg-soft">All paper cash for now.</p>
        )}
      </Tile>

      <nav aria-label="Quick actions" className="col-span-8 grid grid-cols-4 gap-4">
        {actions.map((a, i) => (
          <Link
            key={a.href}
            href={a.href}
            className={cn(
              "group flex min-h-28 items-start justify-between gap-2 rounded-3xl p-6 transition-transform duration-150 hover:-translate-y-0.5",
              i === 0 ? "bg-accent text-on-accent" : "border border-border bg-surface text-fg hover:border-fg-soft",
            )}
          >
            <span className="text-xl font-semibold tracking-tight">{a.name}</span>
            <span
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full transition-transform group-hover:rotate-45",
                i === 0 ? "bg-on-accent/10" : "bg-raised",
              )}
            >
              <Arrow />
            </span>
          </Link>
        ))}
      </nav>

      <Tile as="section" aria-labelledby="holdings-h" col={7} padded={false}>
        <div className="flex items-center justify-between px-7 pt-7">
          <h2 id="holdings-h" className="headline">
            Holdings
          </h2>
          {hasStocks && (
            <Button href="/buy" variant="secondary" size="sm">
              Buy
            </Button>
          )}
        </div>
        {!hasStocks ? (
          <div className="p-7">
            <EmptyState
              title="No stocks yet"
              action={
                <Button href="/buy" size="lg">
                  Buy your first stock
                </Button>
              }
            />
          </div>
        ) : (
          <ul className="mt-4 px-3 pb-3">
            {pf.holdings.map((h) => {
              const total = h.tokens.reduce((a, t) => a + Number(t.qty), 0);
              const pos = pf.positions.find((p) => p.symbol === h.symbol);
              return (
                <li key={h.symbol} className="flex items-center gap-4 rounded-2xl px-4 py-3.5 transition-colors hover:bg-raised">
                  <TickerChip symbol={h.symbol} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{h.symbol}</p>
                    <p className="num truncate text-xs text-fg-soft">
                      {qty(total)} {h.tokens.length > 1 ? "tokens" : "token"}
                      {h.tokens[0]?.priceUsd ? ` @ ${usd(h.tokens[0].priceUsd)}` : ""}
                    </p>
                  </div>
                  {pos ? <ModeBadge mode={pos.mode} /> : <span className="text-xs text-fg-soft">Not hedged</span>}
                  <div className="w-32 text-right">
                    <p className="num text-sm font-medium">{usd(h.valueUsd)}</p>
                    {stockTotal > 0 && <p className="num text-xs text-fg-soft">{pct(Number(h.valueUsd) / stockTotal, 1)} of stocks</p>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Tile>

      <Tile as="section" aria-labelledby="hedges-h" col={5} padded={false}>
        <div className="flex items-center justify-between px-7 pt-7">
          <h2 id="hedges-h" className="headline">
            Active hedges
          </h2>
          {pf.positions.length > 0 && <p className="num text-xs text-fg-soft">{pf.positions.length} open</p>}
        </div>
        {pf.positions.length === 0 ? (
          <div className="p-7">
            <EmptyState
              title="No hedges open"
              action={
                hasStocks ? (
                  <Button href="/shield" variant="secondary">
                    Set up a hedge
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <ul className="mt-4 px-3 pb-3">
            {pf.positions.map((p) => (
              <li key={p.assetId} className="rounded-2xl px-4 py-3.5 transition-colors hover:bg-raised">
                <div className="flex items-center gap-4">
                  <TickerChip symbol={p.symbol} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">
                      {p.symbol}
                    </p>
                    <p className="num truncate text-xs text-fg-soft">
                      {qty(p.size)} short · {usd(p.notionalUsd)} notional
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn("num text-sm font-medium", isNeg(p.unrealizedPnlUsd) && "text-alert")}>{p.unrealizedPnlUsd ? signedUsd(p.unrealizedPnlUsd) : "—"}</p>
                    <ModeBadge mode={p.mode} className="mt-1" />
                  </div>
                </div>
                <p className="num mt-2 pl-15 text-xs text-fg-soft">
                  Liquidation estimate {p.liquidationPrice ? usd(p.liquidationPrice) : "—"}
                  {p.leverage ? ` · ${p.leverage}× isolated` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Tile>
    </Bento>
  );
}
