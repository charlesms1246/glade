"use client";

import Link from "next/link";
import { useState } from "react";
import { FillStatus, WarnIcon } from "@/components/fill-status";
import { ProtectionGauge } from "@/components/charts/protection-gauge";
import { ShieldPlanView } from "@/components/shield-plan-view";
import { TickerChip } from "@/components/ticker-chip";
import { ModeBadge } from "@/components/ui/badge";
import { Bento, Tile } from "@/components/ui/bento";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { approve, type Offer } from "@/lib/client/approve";
import { pct, qty, signedUsd, usd } from "@/lib/client/format";
import { api, errText } from "@/lib/client/http";
import { usePoll } from "@/lib/client/use-poll";
import type { HedgePosition, PortfolioView } from "@/lib/server/portfolio";
import type { ShieldPlan, UnshieldPlan } from "@/lib/server/shield";

/** Open short hedges, one row each: chip, size, mode, notional, liquidation and P&L. */
function PositionList({ positions }: { positions: HedgePosition[] }) {
  return (
    <ul className="mt-5 divide-y divide-border text-sm">
      {positions.map((p) => (
        <li key={p.assetId} className="flex items-center justify-between gap-4 py-3.5">
          <span className="flex items-center gap-3">
            <TickerChip symbol={p.symbol} />
            <span>
              <span className="num flex items-center gap-2 font-medium">
                Short {qty(p.size)} {p.symbol} <ModeBadge mode={p.mode} />
              </span>
              <span className="num mt-0.5 block text-xs text-fg-soft">liq. {p.liquidationPrice ? usd(p.liquidationPrice) : "—"}</span>
            </span>
          </span>
          <span className="num text-right">
            {usd(p.notionalUsd)}
            <span className="block text-xs text-fg-soft">P&amp;L {p.unrealizedPnlUsd ? signedUsd(p.unrealizedPnlUsd) : "—"}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const surfaceBox = "rounded-2xl border border-border bg-surface p-4 text-sm text-fg";

export function ShieldFlow() {
  const { data: pf, refresh } = usePoll<PortfolioView>("/api/portfolio");
  const [ratio, setRatio] = useState(75);
  const [offer, setOffer] = useState<Offer<ShieldPlan> | null>(null);
  const [unshield, setUnshield] = useState<Offer<UnshieldPlan> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{ hedgeId: string; legs: number } | null>(null);
  const [tab, setTab] = useState<"shield" | "unshield">("shield");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function step(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const review = () =>
    step(async () => {
      setNotice(null);
      setPlaced(null);
      setOffer(await api<Offer<ShieldPlan>>("/api/shield/plan", { ratio: (ratio / 100).toFixed(2), kind: "shield" }));
    });
  const confirm = () =>
    step(async () => {
      const r = await approve<ShieldPlan, { hedgeId: string }>(offer!, "/api/shield/confirm");
      setPlaced({ hedgeId: r.hedgeId, legs: offer!.plan.legs.filter((l) => !l.reduceOnly).length });
      setOffer(null);
      setNotice("Hedge queued.");
      void refresh();
    });
  const reviewUnshield = () => step(async () => setUnshield(await api<Offer<UnshieldPlan>>("/api/shield/unshield/plan", {})));
  const confirmUnshield = () =>
    step(async () => {
      await approve(unshield!, "/api/shield/unshield/confirm");
      setUnshield(null);
      setPlaced(null);
      setNotice("Hedge removal queued.");
      void refresh();
    });

  const hasStocks = pf && pf.holdings.length > 0;
  const unshieldable = pf?.positions.some((p) => p.mode === "shield" || p.mode === "bell" || p.mode === "mixed") ?? false;
  if (!pf) return <Skeleton className="h-[32rem] w-full rounded-3xl" />;

  const hedgedNow = Number(pf.exposure.shielded) + Number(pf.exposure.floored);
  const hedgedAfter = offer ? Number(offer.plan.hedgedAfter) : Math.max(hedgedNow, ratio / 100);
  const stops = [0, 25, 50, 75, 100];
  const tabCls = (on: boolean) =>
    `h-9 rounded-full px-5 text-sm font-medium transition-colors ${on ? "bg-surface text-fg shadow-sm" : "text-fg-soft hover:text-fg"}`;
  const stockValue = Number(pf.stockValueUsd);

  const noticeEl = notice && (
    <div className={`${surfaceBox} mt-4`} aria-live="polite">
      {notice} <Link href="/activity" className="text-accent-ink underline underline-offset-4">Activity</Link>
      {placed && <FillStatus match={(it) => it.hedgeId === placed.hedgeId} expected={placed.legs} />}
    </div>
  );
  const errorEl = error && (
    <p role="alert" className={`${surfaceBox} mt-4 flex items-start gap-2 border-dashed !border-fg/50 font-medium`}>
      <WarnIcon className="mt-0.5 h-4 w-4" />
      {error}
    </p>
  );

  return (
    <Bento>
      {unshieldable && (
        <div className="col-span-12">
          <div role="tablist" aria-label="Hedge or remove hedge" className="inline-flex gap-1 rounded-full bg-raised p-1">
            <button role="tab" id="tab-shield" aria-selected={tab === "shield"} aria-controls="panel-shield" onClick={() => setTab("shield")} className={tabCls(tab === "shield")}>
              Hedge
            </button>
            <button role="tab" id="tab-unshield" aria-selected={tab === "unshield"} aria-controls="panel-unshield" onClick={() => setTab("unshield")} className={tabCls(tab === "unshield")}>
              Remove hedge
            </button>
          </div>
        </div>
      )}

      {tab === "unshield" && unshieldable ? (
        <div id="panel-unshield" role="tabpanel" aria-labelledby="tab-unshield" className="col-span-12 grid grid-cols-12 gap-4">
          <Tile as="section" col={7} aria-labelledby="open-hedges">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="open-hedges" className="headline">Open hedges</h2>
              <p className="num text-xs text-fg-soft">{pf.positions.length} open</p>
            </div>
            <PositionList positions={pf.positions} />
          </Tile>
          <Tile as="section" col={5} aria-labelledby="unshield-h">
            <h2 id="unshield-h" className="headline">Remove hedge</h2>
            {!unshield ? (
              <Button variant="secondary" size="lg" className="mt-auto w-full" loading={busy} onClick={() => void reviewUnshield()}>
                Review removal
              </Button>
            ) : (
              <div className="mt-3 text-sm">
                <ul className="num mt-4 divide-y divide-border rounded-2xl border border-border bg-surface px-4 text-fg">
                  {unshield.plan.legs.map((l, i) => (
                    <li key={`${l.assetId}-${l.qty}`} className="flex justify-between gap-3 py-3">
                      <span>Buy back {qty(l.qty)} {l.symbol}</span>
                      <span className="text-right text-fg-soft">
                        {usd(l.notionalUsd)}
                        <span className="block text-xs">fee {usd(unshield.plan.legFeesUsd[i] ?? "0", 4)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <dl className="num mt-3 flex justify-between rounded-2xl border border-dashed border-border px-4 py-3">
                  <dt className="font-sans text-fg-soft">Estimated fees</dt>
                  <dd>{usd(unshield.plan.feesUsd, 4)}</dd>
                </dl>
                <Button size="lg" className="mt-5 w-full" loading={busy} onClick={() => void confirmUnshield()}>
                  Approve with passkey
                </Button>
                <Button variant="secondary" className="mt-2 w-full" onClick={() => setUnshield(null)}>
                  Cancel
                </Button>
              </div>
            )}
            {noticeEl}
            {errorEl}
          </Tile>
        </div>
      ) : !hasStocks ? (
        <Tile col={12}>
          <EmptyState title="Nothing to shield yet" action={<Button href="/buy">Buy a stock</Button>} />
          {noticeEl}
          {errorEl}
        </Tile>
      ) : (
        <div id="panel-shield" role={unshieldable ? "tabpanel" : undefined} aria-labelledby={unshieldable ? "tab-shield" : undefined} className="col-span-12 grid grid-cols-12 items-start gap-4">
          <div className="col-span-7 grid grid-cols-12 content-start gap-4">
            <Tile as="section" col={12} aria-labelledby="ratio-h" className="p-8">
              <div className="flex items-start justify-between gap-6">
                <div>
                  <h2 id="ratio-h" className="headline">
                    <label htmlFor="ratio">Hedge ratio</label>
                  </h2>
                  <p className="mt-1 text-sm text-fg-soft">of your stock value, {usd(pf.stockValueUsd)}</p>
                </div>
                <output htmlFor="ratio" className="hero-num text-7xl text-fg">
                  {ratio}
                  <span className="text-4xl text-fg-soft">%</span>
                </output>
              </div>

              <div className="mt-6 grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] items-center gap-8">
                <ProtectionGauge before={hedgedNow} value={hedgedAfter} target={ratio / 100} className="h-auto w-full max-w-sm" />
                <dl className="space-y-4">
                  <div className="rounded-2xl bg-raised p-4">
                    <dt className="text-xs text-fg-soft">Already hedged</dt>
                    <dd className="hero-num mt-1 text-3xl">{pct(hedgedNow)}</dd>
                  </div>
                  <div className="rounded-2xl bg-raised p-4">
                    <dt className="text-xs text-fg-soft">
                      <span aria-hidden>→ </span>After this{!offer && " (estimate)"}
                    </dt>
                    <dd className="hero-num mt-1 text-3xl text-accent-ink">{pct(hedgedAfter)}</dd>
                  </div>
                </dl>
              </div>

              <input
                id="ratio"
                type="range"
                min={5}
                max={100}
                step={5}
                value={ratio}
                aria-valuetext={`${ratio} percent of your stock value`}
                onChange={(e) => {
                  setRatio(Number(e.target.value));
                  setOffer(null);
                }}
                className="mt-8 h-8 w-full cursor-pointer accent-[var(--accent-ink)]"
              />
              <div aria-hidden className="num -mt-1 flex justify-between text-xs text-fg-soft">
                {stops.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
              <div className="mt-5 flex items-center justify-between gap-4">
                <div className="flex gap-1 rounded-full bg-raised p-1" role="group" aria-label="Preset ratios">
                  {stops.slice(1).map((s) => (
                    <button
                      key={s}
                      aria-pressed={ratio === s}
                      onClick={() => {
                        setRatio(s);
                        setOffer(null);
                      }}
                      className={`num h-9 min-w-16 rounded-full px-4 text-sm font-medium transition-colors ${ratio === s ? "bg-accent text-on-accent" : "text-fg-soft hover:text-fg"}`}
                    >
                      {s}%
                    </button>
                  ))}
                </div>
                <Button loading={busy && !offer} disabled={busy} onClick={() => void review()}>
                  Review plan
                </Button>
              </div>
              {!offer && errorEl}
            </Tile>

            <Tile as="section" col={12} aria-labelledby="holdings-h">
              <div className="flex items-baseline justify-between gap-3">
                <h2 id="holdings-h" className="headline">Your holdings</h2>
                <p className="num text-xs text-fg-soft">{usd(pf.stockValueUsd)}</p>
              </div>
              <ul className="mt-4 divide-y divide-border">
                {pf.holdings.map((h) => {
                  const share = stockValue > 0 ? Number(h.valueUsd) / stockValue : 0;
                  const row = offer?.plan.rows.find((r) => r.symbol === h.symbol);
                  return (
                    <li key={h.symbol} className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)] items-center gap-6 py-3.5 text-sm">
                      <span className="flex items-center gap-3">
                        <TickerChip symbol={h.symbol} />
                        <span>
                          <span className="font-medium">{h.symbol}</span>
                          <span className="num block text-xs text-fg-soft">{usd(h.valueUsd)}</span>
                        </span>
                      </span>
                      <span>
                        <span className="num text-xs text-fg-soft">{pct(share)} of stock value</span>
                        <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-raised">
                          <span className="block h-full rounded-full bg-fg-soft" style={{ width: `${Math.min(share, 1) * 100}%` }} />
                        </span>
                      </span>
                      <span className="num text-right text-xs text-fg-soft">
                        {row && !row.rejected ? (
                          <>
                            <span className="block text-sm text-fg">Short {qty(row.qty)} {row.perpSymbol}</span>
                            {usd(row.notionalUsd)} in this plan
                          </>
                        ) : row?.rejected ? (
                          "Left out of this plan"
                        ) : offer ? (
                          "No perp in this plan"
                        ) : (
                          "—"
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Tile>
          </div>

          <Tile as="section" col={5} aria-labelledby="receipt-h" className="!sticky top-6 !overflow-visible">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="receipt-h" className="headline">
                {offer ? `Hedge ${Math.round(Number(offer.plan.ratio) * 100)}%` : "Review a plan to see it here"}
              </h2>
              {offer && <p className="num text-xs text-fg-soft">valid 5 min</p>}
            </div>
            {offer && (
              <div className="mt-5">
                <ShieldPlanView plan={offer.plan} />
                <div className="sticky bottom-4 z-10 -mx-2 mt-5 rounded-full bg-surface/90 p-2 backdrop-blur">
                  <Button size="lg" className="w-full" loading={busy} disabled={!offer.plan.ok} onClick={() => void confirm()}>
                    Approve with passkey
                  </Button>
                </div>
                <p className="mt-2 text-xs text-fg-soft">Paper orders fill at the live mark, so final amounts can differ slightly.</p>
              </div>
            )}
            {offer && errorEl}
            {noticeEl}
          </Tile>
        </div>
      )}

      {!unshieldable && pf.positions.length > 0 && (
        <Tile as="section" col={12} aria-labelledby="open-hedges-ro">
          <h2 id="open-hedges-ro" className="headline">Open hedges</h2>
          <PositionList positions={pf.positions} />
        </Tile>
      )}
    </Bento>
  );
}
