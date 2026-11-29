import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ProtectionGauge } from "@/components/charts/protection-gauge";
import { RangeBar } from "@/components/charts/range-bar";
import { LiveStatus } from "@/components/live-status";
import { buttonClass } from "@/components/ui/button";
import { GradientReveal } from "@/components/ui/gradient-reveal";
import { Skeleton } from "@/components/ui/skeleton";
import { WaveFade } from "@/components/ui/wave-fade";
import { GladeWordmark } from "@/components/shell/glade-wordmark";
import { Delta } from "@/components/ui/stat";
import { usd } from "@/lib/client/format";
import { getBellView } from "@/lib/server/bell";
import { recentOrders } from "@/lib/server/verify";
import calibration from "../../../docs/evidence/bell-calibration-NVDA.json";
import d90 from "../../../docs/evidence/replay-NVDA-90d-f0.85.json";
import { ReplayChart } from "./replay/replay-chart";
import { SectionNav } from "./section-nav";

const pct = (x: number) => `${x >= 0 ? "+" : "−"}${(Math.abs(x) * 100).toFixed(2)}%`;
const monoDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const span = (from: string, to: string) => `${monoDate(from).replace(/, \d{4}$/, "")} – ${monoDate(to)}`;

/* Layout pieces */

/** A one-screen section. `ghost` is the copy faded in over the previous reveal (no id, no landmark). */
function Screen({ tone, label, id, ghost, wave, children }: { tone: "bg" | "feature"; label: string; id?: string; ghost?: boolean; wave?: boolean; children: ReactNode }) {
  const surface = tone === "feature" ? "bg-feature text-on-feature" : "bg-bg";
  return (
    <section
      id={ghost ? undefined : id}
      aria-label={ghost ? undefined : label}
      className={`${ghost ? (tone === "feature" ? "text-on-feature" : "") : surface} relative isolate h-svh scroll-mt-0`}
    >
      <div className="mx-auto flex h-full max-w-7xl flex-col px-12 pb-12 pt-24">{children}</div>
      {wave && !ghost && <WaveFade to="var(--bg)" />}
    </section>
  );
}

/** A section at its natural height, with a full-width hairline above it. */
function Block({ id, label, tight, children }: { id?: string; label: string; tight?: boolean; children: ReactNode }) {
  return (
    <section id={id} aria-label={label} className="scroll-mt-20">
      <div className={`mx-auto max-w-7xl px-12 ${tight ? "pb-8 pt-20" : "py-20"}`}>{children}</div>
    </section>
  );
}

/** A framed view of the app. */
function Window({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-[22px] border border-border bg-surface ${className ?? ""}`}>
      <div className="flex items-center gap-3 border-b border-border px-5 py-3 text-xs text-fg-soft">
        <span aria-hidden className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-fg/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-fg/15" />
          <span className="h-2.5 w-2.5 rounded-full bg-fg/15" />
        </span>
        {title}
      </div>
      {children}
    </div>
  );
}

/** Feature header: two-line title on the left; one sentence and a link on the right. */
function FeatureHead({ first, second, body, href, cta }: { first: string; second: string; body: string; href: string; cta: string }) {
  return (
    <div className="grid grid-cols-2 gap-16">
      <h2 className="display-lg">
        {first}
        <br />
        {second}
      </h2>
      <div className="pt-2">
        <p className="max-w-lg text-xl leading-relaxed text-fg/85">{body}</p>
        <Link href={href} className="mt-6 inline-flex items-center gap-1.5 text-sm text-fg-soft transition-colors hover:text-fg">
          {cta} <span aria-hidden>→</span>
        </Link>
      </div>
    </div>
  );
}

/** What a feature includes: label on the left, two columns of items. */
function FeatureList({ items }: { items: string[] }) {
  const half = Math.ceil(items.length / 2);
  const col = (xs: string[]) => (
    <ul className="space-y-2">
      {xs.map((x) => (
        <li key={x} className="flex items-center gap-2 text-fg/85">
          {x}
          <span aria-hidden className="text-fg-soft">
            +
          </span>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="mt-10 grid grid-cols-2 gap-16 text-[15px]">
      <p className="text-fg-soft">Features</p>
      <div className="grid grid-cols-2 divide-x divide-border">
        <div className="pr-8">{col(items.slice(0, half))}</div>
        <div className="pl-8">{col(items.slice(half))}</div>
      </div>
    </div>
  );
}

/* Hero */

function Hero() {
  return (
    <Screen tone="bg" label="Glade">
      <div className="mt-6 flex items-end justify-between gap-12">
        <div>
          <h1 className="display-xl max-w-[18ch]">Protection for tokenized stocks, around the clock</h1>
          <p className="mt-5 text-[15px] text-fg-soft">Hedge a holding, hold a loss target and see the opening price before the bell.</p>
        </div>
        <div className="mb-1 flex shrink-0 gap-3">
          <Link href="/login" className={buttonClass("primary", "md")}>
            Try it on paper
          </Link>
          <Link href="#hedge" className={buttonClass("secondary", "md")}>
            See how it works
          </Link>
        </div>
      </div>
      {/* A screenshot of the app, one per theme, running past the fold. */}
      <div className="relative -mx-6 mt-10 min-h-0 flex-1 rounded-t-[32px] bg-gradient-to-b from-fg/[0.06] to-transparent px-6 pt-6">
        <div className="fade-b h-full overflow-hidden rounded-[22px] border border-border">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/shots/app-dark.jpg" alt="The Glade app: portfolio, protection and hedges" className="hidden w-full dark:block" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/shots/app-light.jpg" alt="The Glade app: portfolio, protection and hedges" className="block w-full dark:hidden" />
        </div>
      </div>
    </Screen>
  );
}

/* Why: what it hedges with, and three principles. */

const perps = ["NVDA", "TSLA", "AAPL", "MU", "SNDK", "INTC", "MRNA", "SP500"];

/** Line illustrations for the principles. */
const art = {
  approve: (
    <svg viewBox="0 0 200 140" className="h-36 w-auto" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden>
      <rect x="40" y="20" width="120" height="100" rx="14" />
      <rect x="55" y="38" width="90" height="10" rx="5" />
      <rect x="55" y="56" width="70" height="10" rx="5" />
      <circle cx="100" cy="94" r="14" />
      <path d="M94 94l4 4 8-9" />
    </svg>
  ),
  bounded: (
    <svg viewBox="0 0 200 140" className="h-36 w-auto" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden>
      <path d="M20 30h160M20 110h160" strokeDasharray="4 4" />
      <path d="M20 90 L60 70 L90 80 L120 50 L150 60 L180 40" />
      {[
        [60, 70],
        [90, 80],
        [120, 50],
        [150, 60],
      ].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3" />
      ))}
    </svg>
  ),
  live: (
    <svg viewBox="0 0 200 140" className="h-36 w-auto" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={50 + i * 8} y={20 + i * 10} width="90" height="70" rx="8" />
      ))}
    </svg>
  ),
};

const principles = [
  { art: art.approve, title: "Approved by you", body: "Each hedge is a plan you sign with your passkey." },
  { art: art.bounded, title: "Inside your limits", body: "Limit adjusts one short, within the mandate you set." },
  { art: art.live, title: "Live prices", body: "Every plan is priced at live True Markets quotes." },
];

function Manifesto() {
  return (
    <Screen tone="feature" label="Why Glade" wave>
      <div className="my-auto">
        <ul aria-label="Perpetuals Glade hedges with" className="flex items-center justify-between text-2xl font-bold tracking-tight text-fg/80">
          {perps.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
        <p className="mt-16 max-w-5xl text-[2.6rem] font-medium leading-[1.15] tracking-[-0.025em]">
          Your stocks trade around the clock. <span className="text-fg-soft">Now your protection does too.</span>
        </p>
        <ul className="mt-16 grid grid-cols-3 divide-x divide-border">
          {principles.map((p) => (
            <li key={p.title} className="px-10 first:pl-0">
              <div className="flex h-40 items-center justify-center text-fg/50">{p.art}</div>
              <h3 className="mt-6 text-[15px] font-medium">{p.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-fg-soft">{p.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </Screen>
  );
}

/* Features */

function ShieldFeature() {
  return (
    <Block id="hedge" label="Hedge">
      <FeatureHead
        first="Hedge"
        second="a holding in one approval"
        body="Choose how much of a holding to hedge. Glade shows the size, margin, fees and funding, and places the short when you approve."
        href="/shield"
        cta="Open Hedge"
      />
      <Window title="Glade · Hedge" className="fade-br mt-12">
        <div className="grid grid-cols-3 divide-x divide-border">
          {[
            { v: 0.25, b: 0, cap: "A quarter hedged" },
            { v: 0.6, b: 0.25, cap: "Raised to 60%" },
            { v: 1, b: 0.6, cap: "Fully hedged" },
          ].map((g) => (
            <div key={g.cap} className="flex flex-col items-center gap-3 px-8 py-12">
              <ProtectionGauge value={g.v} before={g.b} className="h-auto w-full max-w-[16rem]" />
              <p className="text-sm text-fg-soft">{g.cap}</p>
            </div>
          ))}
        </div>
      </Window>
      <FeatureList items={["Passkey approval", "Costs before you sign", "One-step removal", "Over-hedge check", "Live pricing", "Overnight-ready plans"]} />
    </Block>
  );
}

function FloorFeature() {
  const s = d90.summary;
  return (
    <Block id="limit" label="Limit">
      <FeatureHead
        first="Limit"
        second="your losses automatically"
        body={`Set a target, such as ${Number(s.params.floorPct) * 100}% of your starting value. Glade grows or trims the short to hold it.`}
        href="/floor"
        cta="Open Limit"
      />
      <Window title={`Limit replay · NVDA · ${span(s.window.from, s.window.to)}`} className="fade-b mt-12">
        <div className="h-[26rem] p-8">
          <ReplayChart series={d90.series} title="Last 90 days" />
        </div>
      </Window>
      <FeatureList items={["Target with optional ratchet", "Leverage up to 3×", "Daily trade limit", "Pause or revoke at any time", "Every decision explained", "Replay on real prices"]} />
    </Block>
  );
}

async function BellRows() {
  await connection();
  const view = await getBellView(new Date());
  return (
    <ul className="grid grid-cols-2 divide-x divide-border">
      {view.cards.slice(0, 4).map((c, i) => {
        const live = view.closure && c.close && c.impliedOpen;
        return (
          <li key={c.symbol} className={`p-8 ${i > 1 ? "border-t border-border" : ""}`}>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-lg font-medium">{c.symbol}</span>
              {live ? (
                <span className="flex items-baseline gap-3">
                  <span className="hero-num text-3xl">{usd(c.impliedOpen!)}</span>
                  <Delta value={pct(Number(c.impliedOpen) / Number(c.close) - 1)} />
                </span>
              ) : (
                <span className="text-sm text-fg-soft">Next estimate at the close</span>
              )}
            </div>
            {live && <RangeBar className="mt-3" close={Number(c.close)} estimate={Number(c.impliedOpen)} band={Number(c.band)} />}
          </li>
        );
      })}
    </ul>
  );
}

function BellFeature() {
  return (
    <Block id="overnight" label="Overnight">
      <FeatureHead
        first="Overnight"
        second="protection while NYSE is closed"
        body="While NYSE is closed, each stock's perpetual keeps trading. Glade turns its price into an estimate of the open, with a range."
        href="/bell"
        cta="Open Overnight"
      />
      <Window title="Glade · Overnight" className="fade-b mt-12">
        <Suspense fallback={<Skeleton className="h-80 w-full" />}>
          <BellRows />
        </Suspense>
        <div className="border-t border-border px-8 py-4">
          <Suspense fallback={null}>
            <LiveStatus />
          </Suspense>
        </div>
      </Window>
      <FeatureList items={["Opening estimate", "Range from past closures", "Hedge until the open", "Automatic unwind", "Report after the open", "Holiday calendar"]} />
    </Block>
  );
}

/* Recent activity, like a changelog. */

async function LatestOrders() {
  await connection();
  const orders = (await recentOrders().catch(() => [])).slice(0, 4);
  if (orders.length === 0) return null;
  return (
    <ul className="mt-12 grid grid-cols-4 gap-10">
      {orders.map((o, i) => (
        <li key={i}>
          <span aria-hidden className={`block h-2 w-2 rounded-full ${i === 0 ? "bg-accent" : "bg-fg/25"}`} />
          <h3 className="mt-6 text-[15px] font-medium">
            {o.side === "sell" ? "Hedged" : o.reduceOnly ? "Unhedged" : "Bought"} {o.qty} {o.symbol}
          </h3>
          <p className="mt-1 text-[15px] text-fg-soft">{o.source}</p>
          <p className="num mt-4 text-xs text-fg-soft">{monoDate(o.at)}</p>
        </li>
      ))}
    </ul>
  );
}

function Latest() {
  return (
    <Block label="Recent activity" tight>
      <h2 className="display-lg">Recent activity</h2>
      <Suspense fallback={<Skeleton className="mt-12 h-32 w-full" />}>
        <LatestOrders />
      </Suspense>
    </Block>
  );
}

/* Results and the close. */

function Results() {
  const s = d90.summary;
  const cal = calibration.summary;
  const held = s.window.hours - s.result.floorBreaches;
  const closer = Math.round((1 - Number(cal.sigmaBp) / Number(cal.naiveSigmaBp)) * 100);
  return (
    <Screen tone="bg" label="Results" id="proof">
      <div className="mt-2 grid grid-cols-[1.9fr_1fr] gap-3">
        <figure className="flex h-[26rem] flex-col justify-between rounded-[22px] bg-raised p-10">
          <blockquote className="max-w-[24ch] text-[2.1rem] font-medium leading-[1.2] tracking-[-0.02em]">
            Over 90 days of NVDA, Limit held its {Number(s.params.floorPct) * 100}% target in {held.toLocaleString("en-US")} of{" "}
            {s.window.hours.toLocaleString("en-US")} hours.
          </blockquote>
          <figcaption className="text-sm text-fg-soft">Limit replay · NVDA perp · real prices, fees and funding</figcaption>
        </figure>
        <figure className="flex h-[26rem] flex-col justify-between rounded-[22px] bg-fg p-10 text-bg">
          <blockquote className="text-[2.1rem] font-medium leading-[1.2] tracking-[-0.02em]">Overnight estimates were {closer}% closer to the open than the last close.</blockquote>
          <figcaption className="text-sm opacity-60">Overnight calibration · {cal.closures} NVDA closures</figcaption>
        </figure>
      </div>
    </Screen>
  );
}

function Close() {
  return (
    <section aria-label="Get started" className="relative isolate h-svh overflow-hidden bg-feature text-on-feature">
      {/* The wordmark, very large, in the canvas colour behind the call to action (black on the dark grey). */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 flex items-center justify-center text-bg">
        <GladeWordmark className="h-auto w-[88%]" />
      </div>
      <div className="flex h-full flex-col items-center justify-center px-12 text-center">
        <h2 className="display-xl">
          Protection for markets that never close.
          <br />
          <span className="text-fg-soft">Start on paper today.</span>
        </h2>
        <div className="mt-10 flex gap-3">
          <Link href="/login" className={buttonClass("primary", "lg")}>
            Try it on paper
          </Link>
          <Link href="#limit" className={buttonClass("secondary", "lg")}>
            See the replay
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Landing page: hero, why, three features, recent activity, results and a closing call to action.
 * Two gradient reveals, both rising: the hero hands to "why", and the results hand to the close.
 * A section after a reveal overlaps the reveal's end by 100svh + (1 − handoff) × travel and sits under it, so it is
 * already in place when the core fills; a ghost copy fades in over the hill meanwhile.
 */
export default function Landing() {
  return (
    <div data-landing id="top">
      <SectionNav />
      <GradientReveal from="var(--bg)" to="var(--feature)" className="z-[4]" next={<Manifesto />}>
        <Hero />
      </GradientReveal>
      <div className="relative isolate z-[3] -mt-[calc(100svh+18vh)] bg-bg">
        <Manifesto />
        <ShieldFeature />
        <FloorFeature />
        <BellFeature />
        <Latest />
      </div>
      <GradientReveal from="var(--bg)" to="var(--feature)" handoff={1} className="z-[2]" next={<Close />}>
        <Results />
      </GradientReveal>
      <div className="relative isolate z-[1] -mt-[100svh]">
        <Close />
      </div>
    </div>
  );
}
