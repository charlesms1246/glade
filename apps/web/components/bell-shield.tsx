"use client";

import Link from "next/link";
import { useState } from "react";
import { approve, type Offer } from "@/lib/client/approve";
import { api, errText } from "@/lib/client/http";
import type { ShieldPlan } from "@/lib/server/shield";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionLabel } from "@/components/ui/section-label";
import { ShieldPlanView } from "./shield-plan-view";

const at = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" });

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
      <Card tone="sunken" aria-live="polite">
        <p className="label">Queued</p>
        <p className="headline mt-2">Shield until the bell is on</p>
        <p className="mt-2 text-sm">
          It unwinds automatically at {at(offer.plan.unwindAt)}.{" "}
          <Link href="/activity" className="text-forest underline underline-offset-2">
            Follow it in Activity
          </Link>
        </p>
      </Card>
    );
  }

  return (
    <Card as="section" aria-labelledby="shield-bell-h" className="sm:p-8">
      <SectionLabel n={2}>Shield until the bell</SectionLabel>
      <h2 id="shield-bell-h" className="title mt-2">
        Shield until the bell
      </h2>
      <p className="mt-2 text-sm text-ink-soft">
        Hedge your holdings while the market is closed. One passkey approval covers both the hedge now and its reduce-only
        unwind 5 minutes after the open.
      </p>
      <div className="mt-5 flex items-center gap-4">
        <input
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
          className="h-11 w-full accent-[var(--forest)]"
        />
        <span className="num w-16 text-right text-2xl text-forest-deep">{ratio}%</span>
      </div>
      <Button
        className="mt-5"
        loading={busy}
        onClick={() => void step(async () => setOffer(await api<Offer<ShieldPlan>>("/api/shield/plan", { ratio: (ratio / 100).toFixed(2), kind: "bell" })))}
      >
        Review plan
      </Button>
      {offer && (
        <div className="mt-6 rounded-xl bg-sand p-4 sm:p-6">
          {offer.plan.unwindAt && <p className="mb-4 text-sm">Unwinds automatically at {at(offer.plan.unwindAt)}. Fees shown include the unwind.</p>}
          {offer.plan.estimates && offer.plan.estimates.length > 0 && (
            <ul className="num mb-4 space-y-1 text-sm">
              {offer.plan.estimates.map((e) => (
                <li key={e.symbol}>
                  {e.symbol}: close ${Number(e.close).toFixed(2)}, opening estimate ${Number(e.impliedOpen).toFixed(2)} (
                  {Number(e.gap) >= 0 ? "+" : "−"}
                  {Math.abs(Number(e.gap) * 100).toFixed(2)}% ± {(Number(e.band) * 100).toFixed(2)}%)
                </li>
              ))}
            </ul>
          )}
          <ShieldPlanView plan={offer.plan} />
          <Button
            className="mt-6 w-full sm:w-auto"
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
      {error && <p role="alert" className="mt-4 text-sm text-rose">{error}</p>}
    </Card>
  );
}
