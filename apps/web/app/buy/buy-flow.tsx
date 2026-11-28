"use client";

import { useEffect, useId, useState } from "react";
import { FillStatus } from "@/components/fill-status";
import { TickerChip } from "@/components/ticker-chip";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/components/ui/cn";
import { SectionLabel } from "@/components/ui/section-label";
import { approve, type Offer } from "@/lib/client/approve";
import { usd, qty } from "@/lib/client/format";
import { api, errText } from "@/lib/client/http";
import type { BuyPlan } from "@/lib/server/buy";
import type { StockListing } from "@/lib/server/market";

const PRESETS = ["25", "100", "250"];

export function BuyFlow() {
  const uid = useId();
  const listId = `${uid}-list`;
  const [q, setQ] = useState("");
  const [results, setResults] = useState<StockListing[]>([]);
  const [searched, setSearched] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pick, setPick] = useState<StockListing | null>(null);
  const [amount, setAmount] = useState("25");
  const [offer, setOffer] = useState<Offer<BuyPlan> | null>(null);
  const [intentId, setIntentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!q.trim() || pick?.symbol === q) return;
    const t = setTimeout(async () => {
      try {
        setResults((await api<{ results: StockListing[] }>(`/api/stocks?q=${encodeURIComponent(q)}`)).results);
        setSearched(true);
        setActive(0);
      } catch (e) {
        setError(errText(e));
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q, pick]);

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

  const choose = (r: StockListing) => {
    setPick(r);
    setQ(r.symbol);
    setResults([]);
    setOpen(false);
    setOffer(null);
  };
  const preview = () => step(async () => setOffer(await api<Offer<BuyPlan>>("/api/buy/plan", { symbol: pick!.symbol, usd: amount })));
  const confirm = () =>
    step(async () => {
      const r = await approve<BuyPlan, { intentId: string }>(offer!, "/api/buy/confirm");
      setIntentId(r.intentId);
    });

  if (intentId && offer) {
    return (
      <Card aria-live="polite" className="space-y-1">
        <SectionLabel>Order queued</SectionLabel>
        <p className="headline pt-2">Your paper buy of {offer.plan.symbol} is with Glade&apos;s executor</p>
        <p className="text-sm text-ink-soft">
          {usd(offer.plan.usd)} of {offer.plan.symbol} fills at the live price within a few seconds. No real money moves.
        </p>
        <FillStatus match={(it) => it.id === `i:${intentId}`} expected={1} />
        <div className="flex flex-wrap gap-3 pt-5">
          <Button href="/activity">Follow it in Activity</Button>
          <Button href="/shield" variant="secondary">
            Shield your holdings
          </Button>
        </div>
      </Card>
    );
  }

  const showList = open && !pick && results.length > 0;
  const announce = pick
    ? `${pick.symbol} selected`
    : !q.trim() || !searched
      ? ""
      : results.length === 0
        ? "No stocks found"
        : `${results.length} result${results.length === 1 ? "" : "s"}. Use the up and down arrows, then Enter to choose.`;

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <Card className="space-y-7 lg:col-span-3">
        <div>
          <SectionLabel n={1}>Pick a stock</SectionLabel>
          <label htmlFor={`${uid}-q`} className="mt-3 block text-sm font-medium">
            Search by ticker or name
          </label>
          <div className="relative mt-2">
            <input
              id={`${uid}-q`}
              role="combobox"
              aria-expanded={showList}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={showList ? `${uid}-opt-${active}` : undefined}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPick(null);
                setOffer(null);
                setOpen(true);
                if (!e.target.value.trim()) {
                  setResults([]);
                  setSearched(false);
                }
              }}
              onFocus={() => setOpen(true)}
              onBlur={() => setTimeout(() => setOpen(false), 120)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && results.length) {
                  e.preventDefault();
                  setOpen(true);
                  setActive((a) => (a + 1) % results.length);
                } else if (e.key === "ArrowUp" && results.length) {
                  e.preventDefault();
                  setActive((a) => (a - 1 + results.length) % results.length);
                } else if (e.key === "Enter" && showList) {
                  e.preventDefault();
                  choose(results[active]!);
                } else if (e.key === "Escape") setOpen(false);
              }}
              placeholder="e.g. NVDA"
              autoComplete="off"
              className="w-full rounded-xl border border-border bg-paper px-4 py-3 text-base outline-none focus-visible:border-forest focus-visible:ring-2 focus-visible:ring-forest/30"
            />
            <ul
              id={listId}
              role="listbox"
              aria-label="Matching stocks"
              hidden={!showList}
              className="absolute z-10 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-border bg-surface shadow-lg"
            >
              {results.map((r, i) => (
                <li
                  key={r.assetId}
                  id={`${uid}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(r)}
                  onMouseMove={() => setActive(i)}
                  className={cn("flex cursor-pointer items-center gap-3 px-3 py-2.5", i === active && "bg-sand")}
                >
                  <TickerChip symbol={r.symbol} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{r.symbol}</span>
                    <span className="block truncate text-sm text-ink-soft">{r.name ?? "Tokenized US stock"}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p role="status" aria-live="polite" className="sr-only">
              {announce}
            </p>
          </div>
          {pick ? (
            <p className="mt-3 flex items-center gap-3 text-sm">
              <TickerChip symbol={pick.symbol} className="h-8 w-8" />
              <span>
                <span className="font-medium">{pick.symbol}</span> <span className="text-ink-soft">{pick.name}</span>
              </span>
            </p>
          ) : (
            searched && q.trim() && results.length === 0 && <p className="mt-3 text-sm text-ink-soft">No stocks match &ldquo;{q}&rdquo;. Try a ticker like NVDA or AAPL.</p>
          )}
        </div>

        <div>
          <SectionLabel n={2}>Amount</SectionLabel>
          <label htmlFor={`${uid}-amt`} className="mt-3 block text-sm font-medium">
            Amount (USD)
          </label>
          <div className="mt-2 flex items-baseline gap-2 border-b border-border focus-within:border-forest">
            <span aria-hidden className="num text-4xl text-ink-soft">
              $
            </span>
            <input
              id={`${uid}-amt`}
              inputMode="decimal"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setOffer(null);
              }}
              className="num w-full bg-transparent py-2 text-4xl text-forest-deep outline-none sm:text-5xl"
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Quick amounts">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={amount === p}
                onClick={() => {
                  setAmount(p);
                  setOffer(null);
                }}
                className={cn("num h-9 rounded-full border px-4 text-sm transition-colors duration-150", amount === p ? "border-forest bg-forest text-paper" : "border-border text-ink-soft hover:bg-sand")}
              >
                ${p}
              </button>
            ))}
          </div>
        </div>

        <Button size="lg" loading={busy && !offer} disabled={busy || !pick || !amount} onClick={() => void preview()} className="w-full sm:w-auto">
          Preview at live price
        </Button>
        {error && (
          <p role="alert" className="text-sm text-rose">
            {error}
          </p>
        )}
      </Card>

      <div className="lg:col-span-2">
        {offer ? (
          <Card tone="sunken" className="space-y-5 lg:sticky lg:top-6">
            <SectionLabel n={3}>Receipt</SectionLabel>
            <h2 className="headline">
              Buy {offer.plan.symbol} <span className="text-base text-ink-soft">{offer.plan.name}</span>
            </h2>
            <dl className="num grid grid-cols-2 gap-y-2.5 text-sm">
              <dt className="text-ink-soft">Live price</dt>
              <dd className="text-right">{usd(offer.plan.price)}</dd>
              <dt className="text-ink-soft">You pay</dt>
              <dd className="text-right">{usd(offer.plan.usd)}</dd>
              <dt className="text-ink-soft">Fee ({Number(offer.plan.feeBp) / 100}%)</dt>
              <dd className="text-right">{usd(offer.plan.feeUsd, 4)}</dd>
              <dt className="text-ink-soft">You receive (estimate)</dt>
              <dd className="text-right">
                {qty(offer.plan.estQty)} {offer.plan.symbol}
              </dd>
              <dt className="text-ink-soft">Paper cash after</dt>
              <dd className="text-right">{usd(Number(offer.plan.cashUsd) - Number(offer.plan.usd))}</dd>
              <dt className="text-ink-soft">Per-order limit</dt>
              <dd className="text-right">{usd(offer.plan.maxOrderUsd)}</dd>
            </dl>
            <p className="text-xs text-ink-soft">
              Paper order: filled at the live price when the executor runs, so the final amount can differ slightly. This plan is
              valid for 5 minutes.
            </p>
            <Button size="lg" loading={busy} onClick={() => void confirm()} className="w-full">
              Approve with passkey
            </Button>
          </Card>
        ) : (
          <Card tone="sunken" className="text-sm text-ink-soft">
            <SectionLabel n={3}>Receipt</SectionLabel>
            <p className="mt-3">Pick a stock and an amount, then preview. You will see the live price, the fee and an estimate of what you receive before you approve.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
