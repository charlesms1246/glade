import { currentClosure } from "@glade/calendar";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { SectionLabel } from "@/components/ui/section-label";
import { Skeleton } from "@/components/ui/skeleton";
import { connection } from "next/server";
import { Suspense } from "react";
import { BellBoard } from "@/components/bell-board";
import { LiveStatus } from "@/components/live-status";
import { BellAccuracy, BellReportCards } from "@/components/bell-report-cards";
import { BellShield } from "@/components/bell-shield";
import { getBellView } from "@/lib/server/bell";
import { bellAggregate, bellReports } from "@/lib/server/bell-reports";
import { sessionUserId } from "@/lib/server/session";

async function Board() {
  await connection();
  return <BellBoard initial={await getBellView(new Date())} />;
}

async function ShieldUntilBell() {
  await connection();
  if (!currentClosure(new Date())) return null;
  if (!(await sessionUserId())) {
    return (
      <Card tone="sunken" as="section" aria-labelledby="shield-bell-h">
        <SectionLabel n={2}>Shield until the bell</SectionLabel>
        <h2 id="shield-bell-h" className="headline mt-2">
          Hedge your holdings while NYSE is closed
        </h2>
        <p className="mt-2 text-ink-soft">
          <Link href="/login" className="text-forest underline underline-offset-2">
            Sign in
          </Link>{" "}
          to shield your holdings until the bell. Paper trading only.
        </p>
      </Card>
    );
  }
  return <BellShield />;
}

async function Accuracy() {
  await connection();
  return <BellAccuracy a={await bellAggregate()} />;
}

async function MyReports() {
  await connection();
  const uid = await sessionUserId();
  if (!uid) return null;
  return (
    <section className="mt-10" aria-labelledby="my-reports-h">
      <h3 id="my-reports-h" className="headline">
        Your reports
      </h3>
      <div className="mt-4">
        <BellReportCards cards={await bellReports(uid)} />
      </div>
    </section>
  );
}

export default function BellPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6 sm:py-12">
      <PageHeader
        label="Bell · closure-gap estimate"
        title={
          <>
            Where will the stock <em>open</em>?
          </>
        }
        description="While NYSE is closed, each stock's perpetual keeps trading. Bell records the perp's premium to the stock at the close, then reads the perp now to estimate where the stock will open."
        actions={
          <Suspense fallback={<Skeleton className="h-9 w-56" />}>
            <LiveStatus />
          </Suspense>
        }
      />

      <section aria-labelledby="board-h">
        <SectionLabel n={1}>Closure estimates</SectionLabel>
        <h2 id="board-h" className="sr-only">
          Closure estimates
        </h2>
        <div className="mt-4">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <Board />
          </Suspense>
        </div>
      </section>

      <Suspense fallback={null}>
        <ShieldUntilBell />
      </Suspense>

      <section aria-labelledby="accuracy-h">
        <SectionLabel n={3}>Track record</SectionLabel>
        <h2 id="accuracy-h" className="title mt-2">
          How the estimates did
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-ink-soft">
          Across every Shield until the bell: how far the actual open landed from the estimate, and how often it fell inside
          the ± band shown at the time.
        </p>
        <div className="mt-5">
          <Suspense fallback={<Skeleton className="h-24 w-full" />}>
            <Accuracy />
          </Suspense>
        </div>
        <Suspense fallback={null}>
          <MyReports />
        </Suspense>
      </section>
    </div>
  );
}
