"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { FillStatus } from "@/components/fill-status";
import { TickerChip } from "@/components/ticker-chip";
import { Button } from "@/components/ui/button";
import { Bento, Tile } from "@/components/ui/bento";
import { cn } from "@/components/ui/cn";
import { approve, type Offer } from "@/lib/client/approve";
import { usd, qty } from "@/lib/client/format";
import { api, errText } from "@/lib/client/http";
import type { BuyPlan } from "@/lib/server/buy";
import type { StockListing } from "@/lib/server/market";

const PRESETS = ["25", "100", "250"];
const LIST_MAX = 60;

/** Same rule as the server search: ticker starts with, or name contains, the text; an exact ticker first. */
function filterStocks(all: readonly StockListing[], q: string): StockListing[] {
  const t = q.trim().toLowerCase();
  if (!t) return all.slice(0, LIST_MAX);
  const hits = all.filter((s) => s.symbol.toLowerCase().startsWith(t) || (s.name ?? "").toLowerCase().includes(t));
  return hits
    .sort((a, b) => Number(b.symbol.toLowerCase() === t) - Number(a.symbol.toLowerCase() === t) || a.symbol.length - b.symbol.length)
    .slice(0, LIST_MAX);
}

export function BuyFlow() {
  const uid = useId();
  const listId = `${uid}-list`;
  const [q, setQ] = useState("");
  const [all, setAll] = useState<StockListing[] | null>(null);
  const [active, setActive] = useState(0);
  const [pick, setPick] = useState<StockListing | null>(null);
  const [amount, setAmount] = useState("25");
  const [offer, setOffer] = useState<Offer<BuyPlan> | null>(null);
  const [intentId, setIntentId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The whole list is loaded once and filtered locally: no request per keystroke.
  useEffect(() => {
    api<{ results: StockListing[] }>("/api/stocks")
      .then((r) => setAll(r.results))
      .catch((e) => setError(errText(e)));
  }, []);
  const results = useMemo(() => (all ? filterStocks(all, q) : []), [all, q]);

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

  const choose = (r: StockListing) => {
    setPick(r);
    setQ(r.symbol);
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
      <Bento>
        <Tile col={8} aria-live="polite" className="p-8">
          <h2 className="headline">Your paper buy of {offer.plan.symbol} is with Glade&apos;s executor</h2>
          <FillStatus match={(it) => it.id === `i:${intentId}`} expected={1} />
        </Tile>
        <Tile col={4} className="justify-end gap-6">
          <div className="flex flex-col gap-3">
            <Button href="/activity" size="lg" className="w-full">
              Follow it in Activity
            </Button>
            <Button href="/shield" variant="secondary" size="lg" className="w-full">
              Hedge your holdings
            </Button>
          </div>
        </Tile>
      </Bento>
    );
  }

  const showList = !pick && results.length > 0;
  const announce = pick
    ? `${pick.symbol} selected`
    : !q.trim() || !all
      ? ""
      : results.length === 0
        ? "No stocks found"
        : `${results.length} result${results.length === 1 ? "" : "s"}. Use the up and down arrows, then Enter to choose.`;

  const field = "rounded-2xl bg-raised p-5";
  return (
    <Bento>
      <Tile as="section" aria-labelledby={`${uid}-pick-h`} col={7} row={2}>
        <h2 id={`${uid}-pick-h`} className="headline">
          Pick a stock
        </h2>
        <label htmlFor={`${uid}-q`} className="sr-only">
          Search by ticker or name
        </label>
        <div className="relative mt-5">
          <svg aria-hidden viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-fg-soft">
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13.2 13.2 3.8 3.8" />
          </svg>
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
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" && results.length) {
                e.preventDefault();
                setActive((a) => (a + 1) % results.length);
              } else if (e.key === "ArrowUp" && results.length) {
                e.preventDefault();
                setActive((a) => (a - 1 + results.length) % results.length);
              } else if (e.key === "Enter" && showList) {
                e.preventDefault();
                choose(results[active]!);
              }
            }}
            placeholder="e.g. NVDA"
            autoComplete="off"
            className="h-14 w-full rounded-full border border-border bg-bg pl-13 pr-5 text-base outline-none transition-colors focus-visible:border-accent-ink focus-visible:ring-4 focus-visible:ring-accent/20"
          />
        </div>
        <p role="status" aria-live="polite" className="sr-only">
          {announce}
        </p>
        <ul id={listId} role="listbox" aria-label="Matching stocks" hidden={!showList} className="-mx-3 mt-4 max-h-[26rem] overflow-auto">
          {results.map((r, i) => (
            <li
              key={r.assetId}
              id={`${uid}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(r)}
              onMouseMove={() => setActive(i)}
              className={cn("flex cursor-pointer items-center gap-4 rounded-2xl px-4 py-3", i === active && "bg-raised")}
            >
              <TickerChip symbol={r.symbol} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{r.symbol}</span>
                <span className="block truncate text-sm text-fg-soft">{r.name ?? "Tokenized US stock"}</span>
              </span>
              {(r.chain ?? r.venue) && <span className="num text-xs text-fg-soft">{r.chain ?? r.venue}</span>}
            </li>
          ))}
        </ul>
        {!showList &&
          (pick ? (
            <div className="mt-6 flex items-center gap-5 rounded-2xl bg-raised p-5">
              <TickerChip symbol={pick.symbol} className="h-14 w-14 text-sm" />
              <div className="min-w-0 flex-1">
                <p className="headline">{pick.symbol}</p>
                <p className="truncate text-sm text-fg-soft">{pick.name ?? "Tokenized US stock"}</p>
              </div>
              <span className="text-sm font-medium text-accent-ink">Selected</span>
            </div>
          ) : all && q.trim() && results.length === 0 ? (
            <p className="mt-6 text-sm text-fg-soft">No stocks match &ldquo;{q}&rdquo;.</p>
          ) : null)}
      </Tile>

      <Tile as="section" aria-labelledby={`${uid}-order-h`} col={5} row={2}>
        <h2 id={`${uid}-order-h`} className="headline">
          Your order
        </h2>

        <div className="mt-5">
          <div className={field}>
            <div className="flex items-baseline justify-between">
              <label htmlFor={`${uid}-amt`} className="text-sm text-fg-soft">
                You pay
              </label>
              <span className="num text-xs text-fg-soft">USD · paper cash</span>
            </div>
            <div className="mt-2 flex items-baseline gap-1">
              <span aria-hidden className="hero-num text-5xl text-fg-soft">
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
                className="hero-num w-full rounded-lg bg-transparent py-1 text-5xl text-fg outline-none"
              />
            </div>
            <div className="mt-4 flex gap-2" role="group" aria-label="Quick amounts">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={amount === p}
                  onClick={() => {
                    setAmount(p);
                    setOffer(null);
                  }}
                  className={cn(
                    "num h-8 rounded-full px-4 text-xs font-medium transition-colors duration-150",
                    amount === p ? "bg-accent text-on-accent" : "border border-border text-fg-soft hover:bg-line hover:text-fg",
                  )}
                >
                  ${p}
                </button>
              ))}
            </div>
          </div>

          <div aria-hidden className="relative z-10 -my-3 flex justify-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full border-4 border-surface bg-raised text-accent-ink">
              <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 2.5v11M3.5 9 8 13.5 12.5 9" />
              </svg>
            </span>
          </div>

          <div className={field}>
            <div className="flex items-baseline justify-between">
              <p className="text-sm text-fg-soft">You get (estimate)</p>
              {offer && <span className="num text-xs text-fg-soft">@ {usd(offer.plan.price)} live</span>}
            </div>
            <div className="mt-2 flex items-center justify-between gap-4">
              <p className={cn("hero-num truncate text-5xl", !offer && "text-fg-soft")}>{offer ? qty(offer.plan.estQty) : "—"}</p>
              {pick ? (
                <span className="flex shrink-0 items-center gap-2 rounded-full bg-surface py-1 pl-1 pr-3.5">
                  <TickerChip symbol={pick.symbol} className="h-8 w-8 text-[10px]" />
                  <span className="font-medium">{pick.symbol}</span>
                </span>
              ) : (
                <span className="shrink-0 rounded-full border border-dashed border-border px-3.5 py-1.5 text-sm text-fg-soft">Pick a stock</span>
              )}
            </div>
          </div>
        </div>

        {offer ? (
          <div className="mt-5 space-y-2">
            <Button size="lg" loading={busy} onClick={() => void confirm()} className="w-full">
              Approve with passkey
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => void preview()} className="w-full">
              Preview again at live price
            </Button>
          </div>
        ) : (
          <Button size="lg" loading={busy && !offer} disabled={busy || !pick || !amount} onClick={() => void preview()} className="mt-5 w-full">
            Preview at live price
          </Button>
        )}
        {error && (
          <p role="alert" className="mt-3 flex gap-2 text-sm text-alert">
            <span aria-hidden className="font-semibold">
              !
            </span>
            {error}
          </p>
        )}

        <div className="mt-5 rounded-2xl border border-border p-5">
          <h3 className="text-sm font-semibold">Receipt</h3>
          {offer ? (
            <>
              <p className="mt-1 text-xs text-fg-soft">
                Buy {offer.plan.symbol}
                {offer.plan.name ? ` · ${offer.plan.name}` : ""}
              </p>
              <dl className="num mt-4 grid grid-cols-2 gap-y-2.5 text-sm">
                <dt className="text-fg-soft">Live price</dt>
                <dd className="text-right">{usd(offer.plan.price)}</dd>
                <dt className="text-fg-soft">You pay</dt>
                <dd className="text-right">{usd(offer.plan.usd)}</dd>
                <dt className="text-fg-soft">Fee ({Number(offer.plan.feeBp) / 100}%)</dt>
                <dd className="text-right">{usd(offer.plan.feeUsd, 4)}</dd>
                <dt className="border-t border-border pt-2.5 text-fg">You receive (estimate)</dt>
                <dd className="border-t border-border pt-2.5 text-right font-medium">
                  {qty(offer.plan.estQty)} {offer.plan.symbol}
                </dd>
                <dt className="text-fg-soft">Paper cash after</dt>
                <dd className="text-right">{usd(Number(offer.plan.cashUsd) - Number(offer.plan.usd))}</dd>
                <dt className="text-fg-soft">Per-order limit</dt>
                <dd className="text-right">{usd(offer.plan.maxOrderUsd)}</dd>
              </dl>
            </>
          ) : (
            <p className="mt-2 text-sm text-fg-soft">—</p>
          )}
        </div>
      </Tile>
    </Bento>
  );
}
