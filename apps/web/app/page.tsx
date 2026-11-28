import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProtectionGauge } from "@/components/charts/protection-gauge";
import { RangeBar } from "@/components/charts/range-bar";
import { LiveStatus } from "@/components/live-status";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionLabel } from "@/components/ui/section-label";
import { getBellView } from "@/lib/server/bell";
import { apiCallStats, verifyStats } from "@/lib/server/verify";

const modes = [
  {
    name: "Shield",
    line: "One tap to hedge a share of your holdings.",
    body: "Glade sizes a short perpetual against what you hold, shows the cost, funding and liquidation price, and asks for your passkey before anything is placed.",
    art: <ProtectionGauge value={0.6} target={0.75} className="h-auto w-44" />,
  },
  {
    name: "Floor",
    line: "Choose a target, and Glade keeps the hedge on it.",
    body: "You sign a mandate once. Glade raises the hedge as your cushion shrinks and lowers it as you recover. It can only open or trim a short; it never trades your stock or moves your funds.",
    art: <FloorArt />,
  },
  {
    name: "Bell",
    line: "See the gap before the market opens.",
    body: "When NYSE is closed, the perp keeps trading. Bell turns it into an estimate of the opening price, with an error band measured on past closures, and can shield you until the bell.",
    art: <RangeBar close={100} estimate={101.4} band={0.012} hideValues className="w-full max-w-[16rem]" />,
  },
];

/** Static illustration of equity staying above a dashed target line. */
function FloorArt() {
  return (
    <svg viewBox="0 0 200 80" className="h-auto w-48" aria-hidden>
      <path d="M0 18 L40 30 L80 52 L110 36 L150 24 L200 10" fill="none" stroke="var(--forest)" strokeWidth="2.25" strokeLinejoin="round" />
      <path d="M0 50 L200 50" fill="none" stroke="var(--rose)" strokeWidth="1.5" strokeDasharray="6 5" />
      <text x="2" y="64" fontSize="8" fill="var(--rose)" letterSpacing="1">TARGET</text>
    </svg>
  );
}

const fmtDate = (iso: string) => new Date(iso).toLocaleString("en-US", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC", timeZoneName: "short" });

async function HeroCard() {
  await connection();
  const view = await getBellView(new Date());
  const c = view.cards.find((x) => x.symbol === "NVDA");
  const live = c && c.close && c.impliedOpen && view.closure;
  return (
    <Card className="bg-paper">
      <div className="flex items-baseline justify-between gap-3">
        <SectionLabel>Bell · NVDA</SectionLabel>
        <span className="num text-xs text-ink-soft">{live ? `opens ${fmtDate(view.closure!.openAt)}` : "market open"}</span>
      </div>
      {live ? (
        <>
          <p className="mt-4 text-sm text-ink-soft">Estimated opening price while NYSE is closed, with the error band measured on past closures.</p>
          <RangeBar className="mt-4" close={Number(c.close)} estimate={Number(c.impliedOpen)} band={Number(c.band)} />
        </>
      ) : (
        <>
          <p className="mt-4 text-sm text-ink-soft">NYSE is open, so there is no gap to estimate. Bell shows its estimate again from the next close. Shape of a typical estimate:</p>
          <RangeBar className="mt-4" close={100} estimate={101.4} band={0.012} hideValues />
        </>
      )}
      <Link href="/bell" className={buttonClass("secondary", "sm", "mt-5")}>
        See every Bell estimate
      </Link>
    </Card>
  );
}

async function Proof() {
  await connection();
  const stats = await Promise.all([verifyStats(), apiCallStats()]).catch(() => null);
  if (!stats) return null;
  const [v, api] = stats;
  const items = [
    ["Paper accounts", v.paperAccounts],
    ["Orders filled", v.completedOrders],
    ["True Markets API calls", api.total],
  ] as const;
  return (
    <dl className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-3">
      {items.map(([label, n]) => (
        <div key={label} className="bg-surface p-6">
          <dt className="label">{label}</dt>
          <dd className="num mt-2 text-4xl text-forest-deep">{n.toLocaleString("en-US")}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-6">
      <section className="grid items-center gap-10 py-14 lg:grid-cols-[1.1fr_1fr] lg:py-20">
        <div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <SectionLabel>Paper trading · live True Markets prices</SectionLabel>
            <Suspense fallback={<Skeleton className="h-6 w-40" />}>
              <LiveStatus />
            </Suspense>
          </div>
          <h1 className="display-xl mt-6">
            Set the most you are willing to lose, even when <em>Wall Street sleeps</em>.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            Glade protects tokenized US stocks with perpetual futures on True Markets. Hedge in one tap, set a loss target that Glade
            works to keep (a target, not a guarantee), and see the opening estimate while the market is closed.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href="/login" className={buttonClass("primary", "lg")}>
              Try it on paper
            </Link>
            <Link href="/bell" className={buttonClass("secondary", "lg")}>
              See tonight&apos;s estimate
            </Link>
          </div>
        </div>
        <div className="bg-dots rounded-3xl bg-forest-deep p-4 sm:p-8">
          <Suspense fallback={<Skeleton className="h-72 bg-paper/10" />}>
            <HeroCard />
          </Suspense>
        </div>
      </section>

      <section aria-labelledby="modes" className="pb-20 pt-6">
        <h2 id="modes" className="sr-only">
          Three ways to protect a position
        </h2>
        <div className="grid gap-5 md:grid-cols-3">
          {modes.map((m, i) => (
            <Card key={m.name} as="article" className="flex flex-col">
              <SectionLabel n={i + 1}>{m.name}</SectionLabel>
              <div className="mt-6 flex h-28 items-end">{m.art}</div>
              <h3 className="headline mt-6">{m.name}: {m.line}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{m.body}</p>
            </Card>
          ))}
        </div>
        <p className="mt-6">
          <Link href="/replay" className="text-sm font-medium text-forest underline underline-offset-4">
            Replay the Floor on real prices
          </Link>
        </p>
      </section>

      <section aria-labelledby="proof" className="pb-20">
        <SectionLabel>Proof, not promises</SectionLabel>
        <h2 id="proof" className="title mt-3 max-w-2xl">
          Everything runs on <em>paper</em>, in the open.
        </h2>
        <div className="mt-8">
          <Suspense fallback={<Skeleton className="h-28 w-full" />}>
            <Proof />
          </Suspense>
        </div>
        <p className="mt-4 text-sm text-ink-soft">
          Counts come from this deployment&apos;s own records.{" "}
          <Link href="/verify" className="text-forest underline underline-offset-4">
            See the orders and API calls
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
