"use client";

import { useEffect, useState } from "react";
import { RangeBar } from "@/components/charts/range-bar";
import { Card } from "@/components/ui/card";
import { Stat } from "@/components/ui/stat";
import { Pill } from "@/components/ui/badge";
import { signedPct, usd } from "@/lib/client/format";
import type { BellView } from "@/lib/server/bell";

const nyTime = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

function countdown(iso: string, now: number): string {
  let s = Math.max(0, Math.floor((Date.parse(iso) - now) / 1000));
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

function ClosureBanner({ closure }: { closure: NonNullable<BellView["closure"]> }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const passed = Date.parse(closure.openAt) <= now;
  return (
    <Card tone="feature" className="relative overflow-hidden bg-dots">
      <div className="relative flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <p className="label !text-paper/70">Closed · {closure.kind}</p>
          <p className="headline mt-2 !text-paper">
            NYSE reopens {nyTime(closure.openAt)} ET
          </p>
          <p className="mt-1 text-sm text-paper/70">Closed since {nyTime(closure.closeAt)} ET. Estimates below move with the perp.</p>
        </div>
        <div className="text-right" role="timer" aria-label="Time until NYSE opens">
          <p className="label !text-paper/70">Opens in</p>
          <p className="num text-3xl text-paper sm:text-4xl">{passed ? "now" : countdown(closure.openAt, now)}</p>
        </div>
      </div>
    </Card>
  );
}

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
    return (
      <Card tone="sunken">
        <p className="label">Market open</p>
        <p className="headline mt-2">Bell is waiting for the close</p>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">
          The market is open. Bell starts estimating at the close, when the stock stops trading on NYSE and the perp keeps
          moving. Next close {nyTime(view.nextClose)} ET.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      <ClosureBanner closure={view.closure} />
      <ul className="grid gap-4 md:grid-cols-2">
        {view.cards.map((c) => {
          const gapNum = c.gap === null ? null : Number(c.gap);
          const band = Number(c.band);
          return (
            <li key={c.symbol}>
              <Card as="article" aria-label={`${c.symbol} opening estimate`} className="h-full">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="headline">{c.symbol}</h3>
                  <Pill tone="outline">estimate</Pill>
                </div>
                {c.impliedOpen && c.close && c.markNow ? (
                  <>
                    <Stat
                      className="mt-4"
                      label="Opening estimate"
                      value={usd(c.impliedOpen)}
                      delta={gapNum === null ? null : signedPct(gapNum)}
                      note={`± ${(band * 100).toFixed(1)}% band`}
                    />
                    <RangeBar className="mt-4" close={Number(c.close)} estimate={Number(c.impliedOpen)} band={band} />
                    <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-border pt-4">
                      <div>
                        <dt className="label">Close</dt>
                        <dd className="num mt-1 text-sm">{usd(c.close)}</dd>
                      </div>
                      <div>
                        <dt className="label">Perp now</dt>
                        <dd className="num mt-1 text-sm">{usd(c.markNow)}</dd>
                      </div>
                      <div>
                        <dt className="label">Basis</dt>
                        <dd className="num mt-1 text-sm">{c.basisBp} bp</dd>
                      </div>
                    </dl>
                  </>
                ) : (
                  <p className="mt-4 text-sm text-ink-soft">No estimate: {c.error ?? "waiting for data"}.</p>
                )}
              </Card>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-ink-soft">
        Updated {new Date(updated).toLocaleTimeString()} · refreshes every 15 s. The ± band is the root-mean-square error of
        this method over the last {view.calibration.closures} closures ({view.calibration.sigmaBp} bp overall). Estimates, not
        guarantees.
      </p>
    </div>
  );
}
