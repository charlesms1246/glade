"use client";

import Link from "next/link";
import { useState } from "react";
import { FillStatus } from "@/components/fill-status";
import { ShieldPlanView } from "@/components/shield-plan-view";
import { ModeBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionLabel } from "@/components/ui/section-label";
import { Skeleton } from "@/components/ui/skeleton";
import { approve, type Offer } from "@/lib/client/approve";
import { pct, qty, signedUsd, usd } from "@/lib/client/format";
import { api, errText } from "@/lib/client/http";
import { usePoll } from "@/lib/client/use-poll";
import type { PortfolioView } from "@/lib/server/portfolio";
import type { ShieldPlan, UnshieldPlan } from "@/lib/server/shield";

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
      setNotice("Shield queued. The executor opens each leg within a few seconds.");
      void refresh();
    });
  const reviewUnshield = () => step(async () => setUnshield(await api<Offer<UnshieldPlan>>("/api/shield/unshield/plan", {})));
  const confirmUnshield = () =>
    step(async () => {
      await approve(unshield!, "/api/shield/unshield/confirm");
      setUnshield(null);
      setPlaced(null);
      setNotice("Unshield queued. Each hedge is bought back with reduce-only orders.");
      void refresh();
    });

  const hasStocks = pf && pf.holdings.length > 0;
  const unshieldable = pf?.positions.some((p) => p.mode === "shield" || p.mode === "bell" || p.mode === "mixed") ?? false;
  if (!pf) return <Skeleton className="h-64 w-full" />;

  const hedgedNow = Number(pf.exposure.shielded) + Number(pf.exposure.floored);
  const hedgedAfter = offer ? Number(offer.plan.hedgedAfter) : Math.max(hedgedNow, ratio / 100);
  const stops = [0, 25, 50, 75, 100];
  const tabCls = (on: boolean) =>
    `h-10 rounded-full px-5 text-sm font-medium transition-colors ${on ? "bg-forest text-paper" : "text-forest hover:bg-sand"}`;

  return (
    <div className="space-y-6">
      {unshieldable && (
        <div role="tablist" aria-label="Shield or unshield" className="inline-flex gap-1 rounded-full border border-border bg-surface p-1">
          <button role="tab" id="tab-shield" aria-selected={tab === "shield"} aria-controls="panel-shield" onClick={() => setTab("shield")} className={tabCls(tab === "shield")}>
            Shield
          </button>
          <button role="tab" id="tab-unshield" aria-selected={tab === "unshield"} aria-controls="panel-unshield" onClick={() => setTab("unshield")} className={tabCls(tab === "unshield")}>
            Unshield
          </button>
        </div>
      )}

      {tab === "unshield" && unshieldable ? (
        <div id="panel-unshield" role="tabpanel" aria-labelledby="tab-unshield" className="grid gap-6 lg:grid-cols-2">
          <Card as="section" aria-labelledby="open-hedges">
            <h2 id="open-hedges" className="headline">Open hedges</h2>
            <ul className="mt-4 divide-y divide-border text-sm">
              {pf.positions.map((p) => (
                <li key={p.assetId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                  <span className="flex items-center gap-2">
                    <span className="num">Short {qty(p.size)} {p.symbol}</span>
                    <ModeBadge mode={p.mode} />
                  </span>
                  <span className="num text-xs text-ink-soft">
                    {usd(p.notionalUsd)} · liq. {p.liquidationPrice ? usd(p.liquidationPrice) : "—"} · P&amp;L {p.unrealizedPnlUsd ? signedUsd(p.unrealizedPnlUsd) : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
          <Card as="section" tone="sunken" aria-labelledby="unshield-h">
            <h2 id="unshield-h" className="headline">Unshield</h2>
            {!unshield ? (
              <>
                <p className="mt-2 text-sm text-ink-soft">
                  Closes Shield and Bell hedges with reduce-only buys. Your stocks stay as they are, and hedges placed by your Floor mandate stay with the Floor.
                </p>
                <Button variant="secondary" className="mt-5" loading={busy} onClick={() => void reviewUnshield()}>
                  Review unshield
                </Button>
              </>
            ) : (
              <div className="mt-3 text-sm">
                <p>
                  Close {unshield.plan.legs.length} Shield/Bell hedge leg{unshield.plan.legs.length > 1 ? "s" : ""} with reduce-only buys. Estimated
                  fees {usd(unshield.plan.feesUsd, 4)}. Your stocks stay as they are, and hedges placed by your Floor mandate stay with the
                  Floor.
                </p>
                <ul className="num mt-3 divide-y divide-border rounded-xl bg-surface px-4">
                  {unshield.plan.legs.map((l, i) => (
                    <li key={`${l.assetId}-${l.qty}`} className="flex flex-wrap justify-between gap-2 py-2">
                      <span>Buy back {qty(l.qty)} {l.symbol}</span>
                      <span className="text-ink-soft">
                        {usd(l.notionalUsd)} · fee {usd(unshield.plan.legFeesUsd[i] ?? "0", 4)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button loading={busy} onClick={() => void confirmUnshield()}>Approve with passkey</Button>
                  <Button variant="ghost" onClick={() => setUnshield(null)}>Cancel</Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      ) : !hasStocks ? (
        <EmptyState title="Nothing to shield yet" action={<Button href="/buy">Buy a stock</Button>}>
          Shield hedges stocks you hold. Buy one first; it takes a few seconds on paper.
        </EmptyState>
      ) : (
        <div id="panel-shield" role={unshieldable ? "tabpanel" : undefined} aria-labelledby={unshieldable ? "tab-shield" : undefined} className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <Card as="section" aria-labelledby="ratio-h" className="lg:sticky lg:top-6">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="ratio-h" className="headline">
                <label htmlFor="ratio">Hedge ratio</label>
              </h2>
              <output htmlFor="ratio" className="num text-4xl text-forest-deep">{ratio}%</output>
            </div>
            <input
              id="ratio"
              type="range"
              min={5}
              max={100}
              step={5}
              value={ratio}
              aria-valuetext={`${ratio} percent of your stock value`}
              aria-describedby="ratio-help"
              onChange={(e) => {
                setRatio(Number(e.target.value));
                setOffer(null);
              }}
              className="mt-5 h-8 w-full cursor-pointer accent-[var(--forest)]"
            />
            <div aria-hidden className="num -mt-1 flex justify-between text-xs text-ink-soft">
              {stops.map((s) => (
                <span key={s}>{s}</span>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Preset ratios">
              {stops.slice(1).map((s) => (
                <button
                  key={s}
                  aria-pressed={ratio === s}
                  onClick={() => {
                    setRatio(s);
                    setOffer(null);
                  }}
                  className={`h-9 rounded-full px-4 text-sm ${ratio === s ? "bg-forest text-paper" : "border border-forest/30 text-forest hover:bg-sand"}`}
                >
                  {s}%
                </button>
              ))}
            </div>
            <p className="mt-5 rounded-xl bg-sand px-4 py-3 text-sm">
              Already hedged <span className="num font-medium">{pct(hedgedNow)}</span> <span aria-hidden>→</span>
              <span className="sr-only">, after this</span> <span className="num font-medium">{pct(hedgedAfter)}</span>
              {!offer && <span className="text-ink-soft"> (estimate)</span>}
            </p>
            <p id="ratio-help" className="mt-3 text-sm text-ink-soft">
              Share of your stock value ({usd(pf.stockValueUsd)}) offset by a short perp. 100% means a fall in the stock is
              matched by a gain on the hedge, before costs.
            </p>
            <Button className="mt-6 w-full lg:w-auto" loading={busy && !offer} disabled={busy} onClick={() => void review()}>
              Review plan
            </Button>
          </Card>

          <section aria-labelledby="receipt-h">
            <Card tone={offer ? "default" : "sunken"} padded={false} className="overflow-visible">
              <div className="p-5 sm:p-6">
                <SectionLabel>Plan receipt</SectionLabel>
                <h2 id="receipt-h" className="headline mt-1">
                  {offer ? `Shield ${Math.round(Number(offer.plan.ratio) * 100)}%` : "Review a plan to see it here"}
                </h2>
                {offer ? (
                  <div className="mt-5">
                    <ShieldPlanView plan={offer.plan} />
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-ink-soft">
                    Choose a ratio and review the plan. You will see each leg, its margin, fees, funding per day and what happens if stocks fall 10% or 20% before anything is placed.
                  </p>
                )}
              </div>
              {offer && (
                <div className="sticky bottom-20 z-10 rounded-b-2xl border-t border-border bg-surface/95 p-4 backdrop-blur sm:px-6 lg:bottom-4">
                  <Button size="lg" className="w-full" loading={busy} disabled={!offer.plan.ok} onClick={() => void confirm()}>
                    Approve with passkey
                  </Button>
                  <p className="mt-2 text-xs text-ink-soft">
                    Your passkey approves exactly this plan. It is valid for 5 minutes; paper orders fill at the live mark, so final
                    amounts can differ slightly.
                  </p>
                </div>
              )}
            </Card>
          </section>
        </div>
      )}

      {!unshieldable && pf.positions.length > 0 && (
        <Card as="section" aria-labelledby="open-hedges-ro">
          <h2 id="open-hedges-ro" className="headline">Open hedges</h2>
          <ul className="mt-4 divide-y divide-border text-sm">
            {pf.positions.map((p) => (
              <li key={p.assetId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                <span className="flex items-center gap-2">
                  <span className="num">Short {qty(p.size)} {p.symbol}</span>
                  <ModeBadge mode={p.mode} />
                </span>
                <span className="num text-xs text-ink-soft">
                  {usd(p.notionalUsd)} · liq. {p.liquidationPrice ? usd(p.liquidationPrice) : "—"} · P&amp;L {p.unrealizedPnlUsd ? signedUsd(p.unrealizedPnlUsd) : "—"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {notice && (
        <Card tone="sunken" className="text-sm" aria-live="polite">
          {notice} <Link href="/activity" className="text-forest underline">Activity</Link>
          {placed && <FillStatus match={(it) => it.hedgeId === placed.hedgeId} expected={placed.legs} />}
        </Card>
      )}
      {error && <p role="alert" className="text-sm text-rose">{error}</p>}
    </div>
  );
}
