"use client";

import { startAuthentication } from "@simplewebauthn/browser";
import { useState } from "react";
import { WarnIcon } from "@/components/fill-status";
import { Pill } from "@/components/ui/badge";
import { Bento, Tile } from "@/components/ui/bento";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { pct, usd } from "@/lib/client/format";
import { api, errText } from "@/lib/client/http";
import { usePoll } from "@/lib/client/use-poll";
import type { FloorView, MandateOffer } from "@/lib/server/floor";
import { FloorPreview } from "./floor-preview";

type Offer = MandateOffer & { passkey: Parameters<typeof startAuthentication>[0]["optionsJSON"] };

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

function summary(t: { floorPct: string; leverageMax: string; ratchet: boolean; maxTradesDay: number; baseUsd: string }, perps: string[]) {
  const target = t.ratchet
    ? `${pct(t.floorPct)} of your highest equity since signing (starting from ${usd(t.baseUsd)})`
    : `${pct(t.floorPct)} of ${usd(t.baseUsd)}`;
  return `Glade may open or trim a short hedge on the ${list(perps)} perp${perps.length > 1 ? "s" : ""}, up to ${t.leverageMax}× leverage and at most ${t.maxTradesDay} trades a day, aiming to keep your equity above a target of ${target}. It never trades your stock, opens a long position, or moves funds.`;
}

/** Warning line: icon plus dashed outline, no color. */
function RiskAlert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-3 flex items-start gap-2 rounded-2xl border border-dashed border-fg/50 px-4 py-3 text-sm font-medium">
      <WarnIcon className="mt-0.5 h-4 w-4" />
      <span>{children}</span>
    </p>
  );
}

/** Cushion hero, risk meter and the figures behind it. */
function RiskMeter({ v }: { v: FloorView }) {
  const r = v.risk!;
  const room = 1 - Number(v.mandate!.floorPct);
  const fill = Math.max(0, Math.min(1, Number(r.cushionRatio) / room));
  const danger = r.targetAtRisk || r.liquidationAtRisk;
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="cushion-h" className="text-sm font-semibold">Cushion above target</h2>
        {danger ? (
          <span className="flex items-center gap-1.5 rounded-full border border-dashed border-fg/50 px-2.5 py-0.5 text-xs font-medium">
            <WarnIcon className="h-3.5 w-3.5" /> Under watch
          </span>
        ) : (
          <span className="rounded-full bg-raised px-2.5 py-0.5 text-xs font-medium text-fg">On target</span>
        )}
      </div>
      <p className="hero-num mt-6 text-7xl">{pct(r.cushionRatio, 1)}</p>
      <div
        role="meter"
        aria-label="Cushion above target"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(fill * 100)}
        aria-valuetext={`Cushion ${pct(r.cushionRatio, 1)} of equity`}
        className="mt-6 h-3 overflow-hidden rounded-full bg-raised"
      >
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${
            danger ? "bg-[repeating-linear-gradient(135deg,var(--fg)_0_3px,transparent_3px_7px)] outline outline-1 outline-fg/60" : "bg-accent"
          }`}
          style={{ width: `${fill * 100}%` }}
        />
      </div>
      <div aria-hidden className="num mt-1.5 flex justify-between text-[11px] text-fg-soft">
        <span>target</span>
        <span>room {pct(room)}</span>
      </div>
      <dl className="num mt-6 grid grid-cols-2 gap-x-4 gap-y-4 text-sm">
        <div>
          <dt className="font-sans text-xs text-fg-soft">Equity</dt>
          <dd className="mt-0.5 text-lg">{usd(r.equityUsd)}</dd>
        </div>
        <div>
          <dt className="font-sans text-xs text-fg-soft">Target</dt>
          <dd className="mt-0.5 text-lg">{usd(r.targetUsd)}</dd>
        </div>
        <div>
          <dt className="font-sans text-xs text-fg-soft">Hedge now</dt>
          <dd className="mt-0.5 text-lg">{usd(r.hedgeNowUsd)}</dd>
        </div>
        <div>
          <dt className="font-sans text-xs text-fg-soft">Hedge the engine aims for</dt>
          <dd className="mt-0.5 text-lg">{usd(r.hedgeTargetUsd)}</dd>
        </div>
      </dl>
      {r.targetAtRisk && <RiskAlert>Target at risk: the cushion is under 3% of equity.</RiskAlert>}
      {r.liquidationAtRisk && r.minLiqDistance && <RiskAlert>A hedge is {pct(r.minLiqDistance, 1)} from its liquidation price.</RiskAlert>}
    </div>
  );
}

const subCard = "rounded-2xl bg-raised p-5";
const segTrack = "mt-3 inline-flex gap-1 rounded-full bg-surface p-1";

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

  if (!v)
    return loadError ? (
      <p role="alert" className="flex items-center gap-2 rounded-2xl border border-dashed border-fg/50 bg-surface px-4 py-3 text-sm font-medium">
        <WarnIcon /> {loadError}
      </p>
    ) : (
      <Skeleton className="h-[32rem] w-full rounded-3xl" />
    );
  const m = v.mandate;
  const showEditor = editing || !m;
  const lime = (on: boolean) => `h-9 min-w-14 rounded-full px-4 text-sm font-medium transition-colors ${on ? "bg-accent text-on-accent" : "text-fg-soft hover:text-fg"}`;
  const quiet = (on: boolean) => `num h-9 min-w-14 rounded-full px-4 text-sm font-medium transition-colors ${on ? "bg-raised text-fg shadow-sm" : "text-fg-soft hover:text-fg"}`;
  const sliderCls = "mt-3 h-8 w-full cursor-pointer accent-[var(--accent-ink)]";
  const preview = showEditor && !m;

  const signBody = offer && (
    <>
      <h2 id="sign-h" className="headline">Sign mandate v{offer.terms.version}</h2>
      <p className="mt-3 text-sm leading-relaxed">{summary(offer.terms, offer.perps.map((p) => p.symbol))}</p>
      <ul className="mt-4 divide-y divide-border rounded-2xl border border-border bg-surface px-4 text-sm text-fg">
        {offer.perps.map((p) => (
          <li key={p.assetId} className="flex justify-between gap-3 py-2.5">
            <span className="num font-medium">{p.symbol} perp</span>
            <span className="text-fg-soft">hedges {list(p.hedges)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 rounded-2xl border border-dashed border-current/30 px-4 py-3 text-sm">
        <p className="font-semibold">Costs</p>
        <dl className="num mt-2 space-y-1.5">
          <div className="flex justify-between gap-4">
            <dt className="font-sans opacity-70">Fee per Limit trade</dt>
            <dd>0.045% of notional</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-sans opacity-70">Funding on open hedges</dt>
            <dd>hourly, paid or received</dd>
          </div>
        </dl>
      </div>
      <Button size="lg" className="mt-5 w-full" loading={busy} onClick={() => void sign()}>
        Sign with passkey
      </Button>
    </>
  );

  return (
    <Bento className="items-start">
      <div className="col-span-7 grid grid-cols-12 content-start gap-4">
        <Tile as="section" col={12} aria-labelledby="status-h" className="p-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="status-h" className="headline">{preview ? "Target under your equity" : "Equity and target, last 7 days"}</h2>
            {preview && <Pill tone="outline">Preview</Pill>}
          </div>
          <div className="mt-6">
            <FloorPreview preview={preview} floorPct={floorPct} ratchet={ratchet} />
          </div>
        </Tile>

        {showEditor && (
          <section aria-labelledby="builder-h" className="col-span-12 grid grid-cols-12 gap-4">
            <Tile col={12}>
              <div className="flex items-center justify-between gap-6">
                <h2 id="builder-h" className="headline">{m ? "New mandate" : "Set a Limit"}</h2>
                <Button loading={busy && !offer} disabled={busy} onClick={() => void review()}>
                  Review mandate
                </Button>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className={subCard}>
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="floor" className="font-medium">
                      Target
                    </label>
                    <output htmlFor="floor" className="hero-num text-4xl text-fg">{floorPct}%</output>
                  </div>
                  <input id="floor" type="range" min={50} max={99} value={floorPct} aria-valuetext={`${floorPct} percent of your equity`} aria-describedby="floor-help" onChange={(e) => (setFloorPct(Number(e.target.value)), setOffer(null))} className={sliderCls} />
                  <p id="floor-help" className="text-xs text-fg-soft">of your equity{ratchet ? ", rising with new highs" : ""}.</p>
                </div>

                <div className={subCard}>
                  <div className="flex items-baseline justify-between">
                    <label htmlFor="mult" className="font-medium">
                      Multiplier
                    </label>
                    <output htmlFor="mult" className="hero-num text-4xl text-fg">{multiplier}</output>
                  </div>
                  <input id="mult" type="range" min={1} max={10} step={0.5} value={multiplier} onChange={(e) => (setMultiplier(Number(e.target.value)), setOffer(null))} className={sliderCls} />
                </div>

                <div role="group" aria-labelledby="ratchet-l" className={subCard}>
                  <p id="ratchet-l" className="font-medium">Ratchet</p>
                  <div className={segTrack}>
                    <button aria-pressed={ratchet} onClick={() => (setRatchet(true), setOffer(null))} className={lime(ratchet)}>
                      On
                    </button>
                    <button aria-pressed={!ratchet} onClick={() => (setRatchet(false), setOffer(null))} className={lime(!ratchet)}>
                      Off
                    </button>
                  </div>
                </div>

                <div role="group" aria-labelledby="lev-l" className={subCard}>
                  <p id="lev-l" className="font-medium">Leverage cap</p>
                  <div className={segTrack}>
                    {[1, 2, 3].map((l) => (
                      <button key={l} aria-pressed={leverage === l} onClick={() => (setLeverage(l), setOffer(null))} className={quiet(leverage === l)}>
                        {l}×
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Tile>
          </section>
        )}
      </div>

      <div className="col-span-5 grid grid-cols-12 content-start gap-4">
        {error && (
          <p role="alert" className="col-span-12 flex items-start gap-2 rounded-3xl border border-dashed border-fg/50 bg-surface px-5 py-4 text-sm font-medium">
            <WarnIcon className="mt-0.5 h-4 w-4" />
            {error}
          </p>
        )}

        {m && v.risk && (
          <Tile as="section" col={12} aria-labelledby="cushion-h" className="p-8">
            <RiskMeter v={v} />
          </Tile>
        )}

        {!m && (
          <Tile as="section" col={12} aria-labelledby={offer ? "sign-h" : "target-h"} className="p-8">
            {offer ? (
              signBody
            ) : (
              <>
                <h2 id="target-h" className="text-sm font-semibold">Your target</h2>
                <p className="hero-num mt-6 text-7xl">{floorPct}%</p>
                <p className="mt-2 text-sm text-fg-soft">of your equity{ratchet ? ", rising with new highs" : ", fixed"} · up to {leverage}× leverage</p>
              </>
            )}
          </Tile>
        )}

        {m && offer && (
          <Tile as="section" col={12} aria-labelledby="sign-h">
            {signBody}
          </Tile>
        )}

        {m && (
          <Tile as="section" col={12} aria-labelledby="mandate-h">
            <div className="flex items-baseline justify-between gap-2">
              <h2 id="mandate-h" className="headline">Mandate v{m.version}</h2>
              <Pill tone={m.status === "active" ? "accent" : "outline"}>{m.status === "active" ? "Active" : "Paused"}</Pill>
            </div>
            <p className="mt-3 text-sm leading-relaxed">{summary(m, m.perpSymbols)}</p>
            <dl className="num mt-4 grid grid-cols-3 gap-2 text-sm">
              <div className="rounded-2xl bg-raised px-3 py-2.5">
                <dt className="font-sans text-xs text-fg-soft">Target</dt>
                <dd>{pct(m.floorPct)}</dd>
              </div>
              <div className="rounded-2xl bg-raised px-3 py-2.5">
                <dt className="font-sans text-xs text-fg-soft">Multiplier</dt>
                <dd>{m.multiplier}</dd>
              </div>
              <div className="rounded-2xl bg-raised px-3 py-2.5">
                <dt className="font-sans text-xs text-fg-soft">Leverage cap</dt>
                <dd>{m.leverageMax}×</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-fg-soft">Signed {new Date(m.signedAt).toLocaleString()}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              {m.status === "active" && (
                <Button variant="secondary" disabled={busy} onClick={() => void setStatus("pause")}>
                  Pause
                </Button>
              )}
              <button
                onClick={() => {
                  if (window.confirm("Revoke this mandate? Glade will stop managing your hedge. Open hedges stay until you remove them.")) void setStatus("revoke");
                }}
                disabled={busy}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-dashed border-fg/50 px-6 text-sm font-medium text-fg transition-colors hover:bg-raised disabled:opacity-50"
              >
                Revoke
              </button>
              {!editing && (
                <Button variant="ghost" onClick={() => setEditing(true)}>
                  {m.status === "paused" ? "Sign again to resume…" : "Change settings…"}
                </Button>
              )}
            </div>
          </Tile>
        )}

        <Tile as="section" col={12} aria-labelledby="log-h">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="log-h" className="headline">Limit activity</h2>
            {v.log.length > 0 && <p className="num text-xs text-fg-soft">{v.log.length} decisions</p>}
          </div>
          {v.log.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No Limit decisions yet" />
            </div>
          ) : (
            <ol className="mt-5 ml-2 space-y-5 border-l border-border pl-5">
              {v.log.map((l) => {
                const risk = l.action === "floor_at_risk";
                return (
                  <li key={l.id} className="relative">
                    {risk ? (
                      <span aria-hidden className="absolute -left-[1.85rem] top-0 flex h-5 w-5 items-center justify-center rounded-full bg-surface text-fg">
                        <WarnIcon className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <span aria-hidden className="absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full bg-fg-soft" />
                    )}
                    <div className="flex flex-wrap justify-between gap-x-3 text-xs text-fg-soft">
                      <span className="font-medium text-fg">{l.action.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase())}</span>
                      <time dateTime={l.at} className="num">{new Date(l.at).toLocaleString()}</time>
                    </div>
                    <p className={`mt-1 text-sm leading-relaxed ${risk ? "font-medium text-fg" : "text-fg-soft"}`}>{l.explanation}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </Tile>
      </div>
    </Bento>
  );
}
