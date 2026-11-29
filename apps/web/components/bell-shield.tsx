"use client";

import Link from "next/link";
import { useState } from "react";
import { approve, type Offer } from "@/lib/client/approve";
import { api, errText } from "@/lib/client/http";
import type { ShieldPlan } from "@/lib/server/shield";
import { Button } from "@/components/ui/button";
import { Tile } from "@/components/ui/bento";
import { ShieldPlanView } from "./shield-plan-view";

// New York time with an "ET" suffix, like the rest of Bell.
const at = (iso: string) =>
  `${new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso))} ET`;

export function BellShield() {
  const [ratio, setRatio] = useState(100);
  const [offer, setOffer] = useState<Offer<ShieldPlan> | null>(null);
  const [done, setDone] = useState(false);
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

  if (done && offer?.plan.unwindAt) {
    return (
      <Tile col={7} as="section" aria-live="polite" aria-labelledby="shield-bell-h" className="justify-center gap-4 p-9">
        <span aria-hidden className="grid h-12 w-12 place-items-center rounded-full bg-raised text-xl font-semibold text-fg">
          ✓
        </span>
        <h2 id="shield-bell-h" className="title">
          Hedge overnight is <em>on</em>
        </h2>
        <p className="text-fg-soft">
          It unwinds automatically at {at(offer.plan.unwindAt)}.{" "}
          <Link href="/activity" className="text-accent-ink underline underline-offset-2">
            Follow it in Activity
          </Link>
        </p>
      </Tile>
    );
  }

  return (
    <Tile col={7} as="section" aria-labelledby="shield-bell-h" className="p-9">
      <h2 id="shield-bell-h" className="title">
        Hedge <em>overnight</em>
      </h2>
      <div className="mt-8 rounded-2xl bg-raised px-6 py-5">
        <div className="flex items-baseline justify-between">
          <label htmlFor="bell-ratio" className="text-sm text-fg-soft">
            Share of holdings to hedge
          </label>
          <span className="hero-num text-4xl text-fg">{ratio}%</span>
        </div>
        <input
          id="bell-ratio"
          type="range"
          min={5}
          max={100}
          step={5}
          value={ratio}
          aria-label="Hedge ratio"
          onChange={(e) => {
            setRatio(Number(e.target.value));
            setOffer(null);
          }}
          className="mt-3 h-8 w-full accent-[var(--accent-ink)]"
        />
        <div className="num flex justify-between text-xs text-fg-soft" aria-hidden>
          <span>5%</span>
          <span>100%</span>
        </div>
      </div>
      <Button
        className="mt-6 self-start"
        size="lg"
        loading={busy}
        onClick={() => void step(async () => setOffer(await api<Offer<ShieldPlan>>("/api/shield/plan", { ratio: (ratio / 100).toFixed(2), kind: "bell" })))}
      >
        Review plan
      </Button>
      {offer && (
        <div className="mt-8 rounded-2xl border border-border bg-bg p-6">
          {offer.plan.unwindAt && <p className="mb-4 text-sm">Unwinds automatically at {at(offer.plan.unwindAt)}. Fees shown include the unwind.</p>}
          {offer.plan.estimates && offer.plan.estimates.length > 0 && (
            <ul className="num mb-5 divide-y divide-border rounded-xl border border-border text-sm">
              {offer.plan.estimates.map((e) => (
                <li key={e.symbol} className="px-4 py-2.5">
                  {e.symbol}: close ${Number(e.close).toFixed(2)}, opening estimate ${Number(e.impliedOpen).toFixed(2)} (
                  {Number(e.gap) >= 0 ? "+" : "−"}
                  {Math.abs(Number(e.gap) * 100).toFixed(2)}% ± {(Number(e.band) * 100).toFixed(2)}%)
                </li>
              ))}
            </ul>
          )}
          <ShieldPlanView plan={offer.plan} />
          <Button
            className="mt-6"
            size="lg"
            loading={busy}
            disabled={!offer.plan.ok}
            onClick={() =>
              void step(async () => {
                await approve(offer, "/api/shield/confirm");
                setDone(true);
              })
            }
          >
            Approve with passkey
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-dashed border-fg/40 px-4 py-3 text-sm text-alert">
          <span aria-hidden>! </span>
          {error}
        </p>
      )}
    </Tile>
  );
}
