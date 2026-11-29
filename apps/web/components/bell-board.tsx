"use client";

import { useEffect, useState } from "react";
import { RangeBar } from "@/components/charts/range-bar";
import { Tile } from "@/components/ui/bento";
import { Delta } from "@/components/ui/stat";
import { signedPct, usd } from "@/lib/client/format";
import type { BellView } from "@/lib/server/bell";

// Every time on Bell is shown in New York time with an "ET" suffix, so server and browser render the same text.
const nyTime = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
const nyClock = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", second: "2-digit" }).format(new Date(iso));

function countdown(iso: string, now: number): string {
  let s = Math.max(0, Math.floor((Date.parse(iso) - now) / 1000));
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

/**
 * Ticking clock that starts from the server's render time, so the first client render matches the server HTML
 * (no hydration mismatch), then follows the browser clock.
 */
function useNow(serverNow: string) {
  const [now, setNow] = useState(() => Date.parse(serverNow));
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  return now;
}

function ClosureBanner({ closure, serverNow, updated }: { closure: NonNullable<BellView["closure"]>; serverNow: string; updated: string }) {
  const now = useNow(serverNow);
  const passed = Date.parse(closure.openAt) <= now;
  return (
    <Tile col={5} className="justify-between gap-8 p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 className="headline">NYSE reopens {nyTime(closure.openAt)} ET</h2>
        <span className="inline-flex shrink-0 items-center rounded-full border border-border px-3 py-1 text-xs text-fg-soft">{closure.kind} closure</span>
      </div>
      <div role="timer" aria-label="Time until NYSE opens">
        <p className="text-sm text-fg-soft">Opens in</p>
        <p className="hero-num mt-2 text-7xl">{passed ? "now" : countdown(closure.openAt, now)}</p>
        <p className="mt-4 text-sm text-fg-soft">Closed since {nyTime(closure.closeAt)} ET</p>
      </div>
      <p className="border-t border-border pt-4 text-xs text-fg-soft">
        Updated <span className="num">{nyClock(updated)} ET</span>
      </p>
    </Tile>
  );
}

function OpenBanner({ nextClose, serverNow }: { nextClose: string; serverNow: string }) {
  const now = useNow(serverNow);
  const passed = Date.parse(nextClose) <= now;
  return (
    <Tile col={5} className="justify-between gap-8 p-8">
      <div className="flex items-start justify-between gap-4">
        <h2 className="headline">Overnight is waiting for the close</h2>
        <span className="inline-flex shrink-0 items-center rounded-full border border-border px-3 py-1 text-xs text-fg-soft">Market open</span>
      </div>
      <div role="timer" aria-label="Time until NYSE closes">
        <p className="text-sm text-fg-soft">Overnight starts estimating in</p>
        <p className="hero-num mt-2 text-6xl">{passed ? "now" : countdown(nextClose, now)}</p>
        <p className="mt-4 text-sm text-fg-soft">Next close {nyTime(nextClose)} ET</p>
      </div>
    </Tile>
  );
}

/** Round symbol chip: the first letters of the ticker on a raised disc. */
function SymbolChip({ symbol }: { symbol: string }) {
  return (
    <span aria-hidden className="num grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border bg-raised text-xs font-semibold text-fg">
      {symbol.slice(0, 2)}
    </span>
  );
}

/**
 * Bell tiles for the page's bento grid: the closure banner and one tile per symbol.
 * While the market is open it renders a single "waiting for the close" tile instead.
 */
export function BellBoard({ initial }: { initial: BellView }) {
  const [view, setView] = useState(initial);
  const [updated, setUpdated] = useState<string>(initial.now);

  // Estimates move during a closure; while the market is open only a slow check for the next closure is needed.
  const closed = view.closure !== null;
  useEffect(() => {
    const load = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch("/api/bell");
        if (r.ok) {
          const v = (await r.json()) as BellView;
          setView(v);
          setUpdated(v.now);
        }
      } catch {
        // Keep showing the last estimate; the next tick retries.
      }
    };
    const t = setInterval(load, closed ? 15_000 : 60_000);
    return () => clearInterval(t);
  }, [closed]);

  if (!view.closure) {
    return <OpenBanner nextClose={view.nextClose} serverNow={initial.now} />;
  }

  return (
    <>
      <ClosureBanner closure={view.closure} serverNow={initial.now} updated={updated} />
      {view.cards.map((c) => {
        const gapNum = c.gap === null ? null : Number(c.gap);
        const band = Number(c.band);
        return (
          <Tile key={c.symbol} as="article" col={6} aria-label={`${c.symbol} opening estimate`} className="gap-5">
            <div className="flex items-center gap-3">
              <SymbolChip symbol={c.symbol} />
              <h3 className="headline">{c.symbol}</h3>
              <span className="label ml-auto">Opening estimate</span>
            </div>
            {c.impliedOpen && c.close && c.markNow ? (
              <>
                <div className="flex items-baseline gap-3">
                  <span className="hero-num text-5xl">{usd(c.impliedOpen)}</span>
                  {gapNum !== null && <Delta value={signedPct(gapNum)} />}
                  <span className="num ml-auto text-xs text-fg-soft">± {(band * 100).toFixed(1)}% band</span>
                </div>
                <RangeBar close={Number(c.close)} estimate={Number(c.impliedOpen)} band={band} />
                <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-border pt-4">
                  <div>
                    <dt className="label">Close</dt>
                    <dd className="num mt-1 text-sm">{usd(c.close)}</dd>
                  </div>
                  <div className="text-center">
                    <dt className="label">Perp now</dt>
                    <dd className="num mt-1 text-sm">{usd(c.markNow)}</dd>
                  </div>
                  <div className="text-right">
                    <dt className="label">Basis</dt>
                    <dd className="num mt-1 text-sm">{c.basisBp} bp</dd>
                  </div>
                </dl>
              </>
            ) : (
              <p className="flex flex-1 items-center rounded-2xl border border-dashed border-border px-5 py-8 text-sm text-fg-soft">
                No estimate: {c.error ?? "waiting for data"}.
              </p>
            )}
          </Tile>
        );
      })}
    </>
  );
}
