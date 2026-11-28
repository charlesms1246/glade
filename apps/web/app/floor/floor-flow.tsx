"use client";

import { startAuthentication } from "@simplewebauthn/browser";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Pill } from "@/components/ui/badge";
import { SectionLabel } from "@/components/ui/section-label";
import { Skeleton } from "@/components/ui/skeleton";
import { Stat } from "@/components/ui/stat";
import { FloorPreview } from "./floor-preview";
import { useState } from "react";
import { pct, usd } from "@/lib/client/format";
import { api, errText } from "@/lib/client/http";
import { usePoll } from "@/lib/client/use-poll";
import type { FloorView, MandateOffer } from "@/lib/server/floor";

type Offer = MandateOffer & { passkey: Parameters<typeof startAuthentication>[0]["optionsJSON"] };

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

function summary(t: { floorPct: string; leverageMax: string; ratchet: boolean; maxTradesDay: number; baseUsd: string }, perps: string[]) {
  const target = t.ratchet
    ? `${pct(t.floorPct)} of your highest equity since signing (starting from ${usd(t.baseUsd)})`
    : `${pct(t.floorPct)} of ${usd(t.baseUsd)}`;
  return `Glade may open or trim a short hedge on the ${list(perps)} perp${perps.length > 1 ? "s" : ""}, up to ${t.leverageMax}× leverage and at most ${t.maxTradesDay} trades a day, aiming to keep your equity above a target of ${target}. It never trades your stock, opens a long position, or moves funds.`;
}

function RiskMeter({ v }: { v: FloorView }) {
  const r = v.risk!;
  const room = 1 - Number(v.mandate!.floorPct);
  const fill = Math.max(0, Math.min(1, Number(r.cushionRatio) / room));
  const danger = r.targetAtRisk || r.liquidationAtRisk;
  return (
    <div>
      <Stat
        label="Cushion above target"
        value={<span className={danger ? "text-rose" : undefined}>{pct(r.cushionRatio, 1)}</span>}
        note={danger ? "Under watch" : "Room before equity reaches the target"}
      />
      <div
        role="meter"
        aria-label="Cushion above target"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fill * 100)}
        aria-valuetext={`Cushion ${pct(r.cushionRatio, 1)} of equity`}
        className="mt-3 h-3 overflow-hidden rounded-full bg-sand-deep"
      >
        <div className={`h-full ${danger ? "bg-rose" : "bg-forest"} transition-[width] duration-500`} style={{ width: `${fill * 100}%` }} />
      </div>
      <dl className="num mt-5 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div>
          <dt className="font-sans text-ink-soft">Equity</dt>
          <dd>{usd(r.equityUsd)}</dd>
        </div>
        <div>
          <dt className="font-sans text-ink-soft">Target</dt>
          <dd>{usd(r.targetUsd)}</dd>
        </div>
        <div>
          <dt className="font-sans text-ink-soft">Hedge now</dt>
          <dd>{usd(r.hedgeNowUsd)}</dd>
        </div>
        <div>
          <dt className="font-sans text-ink-soft">Hedge the engine aims for</dt>
          <dd>{usd(r.hedgeTargetUsd)}</dd>
        </div>
      </dl>
      {r.targetAtRisk && <p role="alert" className="mt-3 text-sm text-rose">Target at risk: the cushion is under 3% of equity. A sharp move could take equity below the target.</p>}
      {r.liquidationAtRisk && r.minLiqDistance && (
        <p role="alert" className="mt-3 text-sm text-rose">A hedge is {pct(r.minLiqDistance, 1)} from its liquidation price (under 15%).</p>
      )}
    </div>
  );
}

export function FloorFlow() {
  const { data: v, error: loadError, refresh } = usePoll<FloorView>("/api/floor");
  const [editing, setEditing] = useState(false);
  const [floorPct, setFloorPct] = useState(85);
  const [multiplier, setMultiplier] = useState(4);
  const [ratchet, setRatchet] = useState(true);
  const [leverage, setLeverage] = useState(2);
  const [offer, setOffer] = useState<Offer | null>(null);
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
    step(async () =>
      setOffer(
        await api<Offer>("/api/floor/offer", {
          floorPct: (floorPct / 100).toFixed(2),
          multiplier: multiplier.toFixed(1),
          ratchet,
          leverageMax: leverage.toFixed(1),
        }),
      ),
    );
  const sign = () =>
    step(async () => {
      const assertion = await startAuthentication({ optionsJSON: offer!.passkey });
      await api("/api/floor/sign", { terms: offer!.terms, issuedAt: offer!.issuedAt, tag: offer!.tag, assertion });
      setOffer(null);
      setEditing(false);
      await refresh();
    });
  const setStatus = (to: "pause" | "revoke") =>
    step(async () => {
      await api(`/api/floor/${to}`, {});
      await refresh();
    });

  if (!v) return loadError ? <p className="text-rose">{loadError}</p> : <Skeleton className="h-64 w-full" />;
  const m = v.mandate;
  const showEditor = editing || !m;
  const mark = (on: boolean) => `h-10 rounded-full px-5 text-sm font-medium transition-colors ${on ? "bg-forest text-paper" : "border border-forest/30 text-forest hover:bg-sand"}`;
  const sliderCls = "mt-2 h-8 w-full cursor-pointer accent-[var(--forest)]";

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="space-y-6">
        {m && (
          <Card as="section" aria-labelledby="mandate-h">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="mandate-h" className="headline">Mandate v{m.version}</h2>
              <Pill tone={m.status === "active" ? "forest" : "neutral"}>{m.status === "active" ? "Active" : "Paused"}</Pill>
            </div>
            <p className="mt-3 leading-relaxed">{summary(m, m.perpSymbols)}</p>
            <p className="mt-2 text-xs text-ink-soft">
              Multiplier {m.multiplier} · signed {new Date(m.signedAt).toLocaleString()} · Glade checks every 30 seconds and waits at
              least 10 minutes between trades.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {m.status === "active" && (
                <Button variant="secondary" disabled={busy} onClick={() => void setStatus("pause")}>
                  Pause
                </Button>
              )}
              <button
                onClick={() => {
                  if (window.confirm("Revoke this mandate? Glade will stop managing your hedge. Open hedges stay until you unshield.")) void setStatus("revoke");
                }}
                disabled={busy}
                className="inline-flex h-10 items-center justify-center rounded-full border border-rose/40 px-5 text-sm font-medium text-rose transition-colors hover:bg-rose/10 disabled:opacity-50"
              >
                Revoke
              </button>
              {!editing && (
                <Button variant="ghost" onClick={() => setEditing(true)}>
                  {m.status === "paused" ? "Sign again to resume…" : "Change settings…"}
                </Button>
              )}
            </div>
            <p className="mt-3 text-xs text-ink-soft">
              Pausing or revoking stops new Floor trades. Hedges already open stay open until you close them on{" "}
              <Link href="/shield" className="text-forest underline">
                Shield
              </Link>
              .
            </p>
          </Card>
        )}

        {showEditor && (
          <Card as="section" aria-labelledby="builder-h">
            <SectionLabel>Mandate builder</SectionLabel>
            <h2 id="builder-h" className="headline mt-1">{m ? "New mandate" : "Set a Floor"}</h2>
            <p className="mt-2 text-sm text-ink-soft">
              Choose a target for your equity. Glade raises the hedge as the cushion above the target shrinks and lowers it as
              you recover. The target is what Glade aims for; fast gaps, fees and funding can still take equity below it.
            </p>

            <div className="mt-6 flex items-baseline justify-between">
              <label htmlFor="floor" className="font-medium">
                Target
              </label>
              <output htmlFor="floor" className="num text-3xl text-forest-deep">{floorPct}%</output>
            </div>
            <input id="floor" type="range" min={50} max={99} value={floorPct} aria-valuetext={`${floorPct} percent of your equity`} aria-describedby="floor-help" onChange={(e) => (setFloorPct(Number(e.target.value)), setOffer(null))} className={sliderCls} />
            <p id="floor-help" className="text-xs text-ink-soft">of your equity{ratchet ? ", rising with new highs" : ""}.</p>

            <div className="mt-6 flex items-baseline justify-between">
              <label htmlFor="mult" className="font-medium">
                Multiplier
              </label>
              <output htmlFor="mult" className="num text-xl">{multiplier}</output>
            </div>
            <input id="mult" type="range" min={1} max={10} step={0.5} value={multiplier} aria-describedby="mult-help" onChange={(e) => (setMultiplier(Number(e.target.value)), setOffer(null))} className={sliderCls} />
            <p id="mult-help" className="text-xs text-ink-soft">Stock exposure kept unhedged = multiplier × cushion. Higher keeps more upside and hedges later.</p>

            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div role="group" aria-labelledby="ratchet-l">
                <p id="ratchet-l" className="font-medium">Ratchet</p>
                <div className="mt-2 flex gap-2">
                  <button aria-pressed={ratchet} onClick={() => (setRatchet(true), setOffer(null))} className={mark(ratchet)}>
                    On
                  </button>
                  <button aria-pressed={!ratchet} onClick={() => (setRatchet(false), setOffer(null))} className={mark(!ratchet)}>
                    Off
                  </button>
                </div>
                <p className="mt-2 text-xs text-ink-soft">On: the target follows your highest equity. Off: it stays fixed.</p>
              </div>
              <div role="group" aria-labelledby="lev-l">
                <p id="lev-l" className="font-medium">Leverage cap</p>
                <div className="mt-2 flex gap-2">
                  {[1, 2, 3].map((l) => (
                    <button key={l} aria-pressed={leverage === l} onClick={() => (setLeverage(l), setOffer(null))} className={mark(leverage === l)}>
                      {l}×
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-xs text-ink-soft">Lower leverage posts more margin and sits further from liquidation.</p>
              </div>
            </div>

            <Button className="mt-8 w-full sm:w-auto" loading={busy && !offer} disabled={busy} onClick={() => void review()}>
              Review mandate
            </Button>
          </Card>
        )}

        {offer && (
          <Card as="section" tone="sunken" aria-labelledby="sign-h" className="space-y-3">
            <h2 id="sign-h" className="headline">Sign mandate v{offer.terms.version}</h2>
            <p className="leading-relaxed">{summary(offer.terms, offer.perps.map((p) => p.symbol))}</p>
            <ul className="space-y-1 text-sm text-ink-soft">
              {offer.perps.map((p) => (
                <li key={p.assetId}>
                  {p.symbol} perp hedges {list(p.hedges)}
                </li>
              ))}
            </ul>
            <p className="text-xs text-ink-soft">
              Costs: each Floor trade pays a 0.045% fee on its notional, and open hedges pay or receive hourly funding. Signing
              replaces any earlier mandate. You can pause or revoke at any time.
            </p>
            <div className="sticky bottom-20 z-10 -mx-5 rounded-b-2xl bg-sand/95 px-5 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:m-0 lg:p-0">
              <Button size="lg" className="w-full sm:w-auto" loading={busy} onClick={() => void sign()}>
                Sign with passkey
              </Button>
            </div>
          </Card>
        )}
        {error && <p role="alert" className="text-sm text-rose">{error}</p>}
      </div>

      <div className="space-y-6">
        <Card as="section" aria-labelledby="status-h">
          <SectionLabel>{showEditor && !m ? "Target preview" : "Status"}</SectionLabel>
          <h2 id="status-h" className="headline mt-1">{showEditor && !m ? "Target under your equity" : "Equity and target, last 7 days"}</h2>
          <div className="mt-4">
            <FloorPreview preview={showEditor && !m} floorPct={floorPct} ratchet={ratchet} />
          </div>
          {showEditor && !m && <p className="mt-3 text-xs text-ink-soft">Preview only: the dashed line shows where a {floorPct}% target would have sat against your recent equity. It is a target, not a guarantee.</p>}
          {m && v.risk && (
            <div className="mt-6 border-t border-border pt-6">
              <RiskMeter v={v} />
            </div>
          )}
        </Card>

        <section aria-labelledby="log-h">
          <h2 id="log-h" className="headline">Floor activity</h2>
          {v.log.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No Floor decisions yet">Each time Glade adjusts the hedge, it writes the reason here.</EmptyState>
            </div>
          ) : (
            <ol className="mt-4 space-y-4 border-l border-border pl-5">
              {v.log.map((l) => (
                <li key={l.id} className="relative">
                  <span aria-hidden className={`absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full ${l.action === "floor_at_risk" ? "bg-rose" : "bg-moss"}`} />
                  <div className="flex flex-wrap justify-between gap-x-3 text-xs text-ink-soft">
                    <span className="label">{l.action.replaceAll("_", " ")}</span>
                    <time dateTime={l.at}>{new Date(l.at).toLocaleString()}</time>
                  </div>
                  <p className={`mt-1 text-sm leading-relaxed ${l.action === "floor_at_risk" ? "text-rose" : ""}`}>{l.explanation}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
