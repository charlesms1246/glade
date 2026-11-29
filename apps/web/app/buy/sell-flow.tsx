"use client";

import { useState } from "react";
import { FillStatus } from "@/components/fill-status";
import { Bento, Tile } from "@/components/ui/bento";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { approve, type Offer } from "@/lib/client/approve";
import { usd } from "@/lib/client/format";
import { api, errText } from "@/lib/client/http";
import { usePoll } from "@/lib/client/use-poll";
import type { SellPlan } from "@/lib/server/buy";
import type { PortfolioView } from "@/lib/server/portfolio";

interface Lot {
  stock: string;
  token: string;
  qty: string;
  valueUsd: string;
}

const shares = (q: string) => (Number(q) >= 1 ? Number(q).toFixed(4) : Number(q).toPrecision(4)).replace(/\.?0+$/, "");

/** Sell part or all of a stock you hold: pick a holding, choose how much, approve with your passkey. */
export function SellFlow() {
  const { data } = usePoll<PortfolioView>("/api/portfolio");
  const lots: Lot[] = (data?.holdings ?? []).flatMap((h) => h.tokens.filter((t) => Number(t.qty) > 0).map((t) => ({ stock: h.symbol, token: t.symbol, qty: t.qty, valueUsd: t.valueUsd })));
  const [pick, setPick] = useState<Lot | null>(null);
  const [part, setPart] = useState(1);
  const [offer, setOffer] = useState<Offer<SellPlan> | null>(null);
  const [intentId, setIntentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function step(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(errText(e));
      // An expired plan can't be approved; go back to the preview step.
      if (/expired/i.test(errText(e))) setOffer(null);
    } finally {
      setBusy(false);
    }
  }

  const qty = pick ? (part === 1 ? pick.qty : (Number(pick.qty) * part).toFixed(8)) : "0";
  const hedged = pick && (data?.positions ?? []).some((p) => p.symbol === pick.stock);
  const preview = () => step(async () => setOffer(await api<Offer<SellPlan>>("/api/sell/plan", { symbol: pick!.token, qty })));
  const confirm = () =>
    step(async () => {
      const r = await approve<SellPlan, { intentId: string }>(offer!, "/api/sell/confirm");
      setIntentId(r.intentId);
    });

  if (intentId && offer) {
    return (
      <Bento>
        <Tile col={8} aria-live="polite" className="p-8">
          <h2 className="headline">Selling {shares(offer.plan.qty)} {offer.plan.symbol}</h2>
          <FillStatus match={(it) => it.id === `i:${intentId}`} expected={1} />
        </Tile>
        <Tile col={4} className="justify-end">
          <Button href="/activity" size="lg" className="w-full">
            Follow it in Activity
          </Button>
        </Tile>
      </Bento>
    );
  }

  return (
    <Bento>
      <Tile as="section" aria-labelledby="sell-pick-h" col={7} row={2}>
        <h2 id="sell-pick-h" className="headline">
          Your stocks
        </h2>
        {data && lots.length === 0 && <p className="mt-6 text-fg-soft">You don&apos;t hold any stocks yet.</p>}
        <ul className="mt-5 space-y-2">
          {lots.map((l) => (
            <li key={l.token}>
              <button
                type="button"
                aria-pressed={pick?.token === l.token}
                onClick={() => {
                  setPick(l);
                  setPart(1);
                  setOffer(null);
                }}
                className={cn("flex w-full items-center justify-between rounded-2xl px-5 py-4 text-left transition-colors", pick?.token === l.token ? "bg-raised" : "hover:bg-raised/60")}
              >
                <span>
                  <span className="font-bold">{l.token}</span>
                  <span className="ml-3 text-sm text-fg-soft">{shares(l.qty)} shares</span>
                </span>
                <span className="num">{usd(l.valueUsd)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Tile>

      <Tile as="section" aria-labelledby="sell-order-h" col={5} row={2} className="gap-4">
        <h2 id="sell-order-h" className="headline">
          Your order
        </h2>
        <div className="rounded-2xl bg-raised p-5">
          <p className="text-sm text-fg-soft">You sell</p>
          <p className="hero-num mt-2 text-4xl">{pick ? `${shares(qty)} ${pick.token}` : "—"}</p>
          <div className="mt-4 flex gap-2" role="group" aria-label="How much to sell">
            {[0.25, 0.5, 1].map((p) => (
              <button
                key={p}
                type="button"
                disabled={!pick}
                aria-pressed={part === p}
                onClick={() => {
                  setPart(p);
                  setOffer(null);
                }}
                className={cn("rounded-full px-3 py-1 text-sm transition-colors disabled:opacity-40", part === p ? "bg-accent text-on-accent" : "text-fg-soft hover:text-fg")}
              >
                {p === 1 ? "All" : `${p * 100}%`}
              </button>
            ))}
          </div>
        </div>
        {hedged && <p className="text-sm text-fg-soft">You have a {pick?.stock} hedge. It stays open after the sale; remove it on Hedge if you no longer need it.</p>}
        {!offer ? (
          <Button size="lg" className="w-full" disabled={!pick} loading={busy} onClick={() => void preview()}>
            Preview at live price
          </Button>
        ) : (
          <>
            <dl className="space-y-2 rounded-2xl border border-border p-5 text-sm">
              {[
                ["Live price", usd(offer.plan.price)],
                ["You sell", `${shares(offer.plan.qty)} ${offer.plan.symbol}`],
                ["Proceeds", usd(offer.plan.proceedsUsd)],
                [`Fee (${Number(offer.plan.feeBp) / 100}%)`, `−${usd(offer.plan.feeUsd)}`],
                ["You receive (estimate)", usd(offer.plan.netUsd)],
                ["Paper cash after", usd(offer.plan.cashAfterUsd)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-fg-soft">{k}</dt>
                  <dd className="num">{v}</dd>
                </div>
              ))}
            </dl>
            <Button size="lg" className="w-full" loading={busy} onClick={() => void confirm()}>
              Approve with passkey
            </Button>
          </>
        )}
        {error && <p role="alert" className="text-sm">{error}</p>}
      </Tile>
    </Bento>
  );
}
