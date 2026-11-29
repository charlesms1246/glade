import { currentClosure } from "@glade/calendar";
import Link from "next/link";
import { Bento, Tile } from "@/components/ui/bento";
import { buttonClass } from "@/components/ui/button";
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
      <Tile col={7} as="section" aria-labelledby="shield-bell-h" className="justify-between gap-8 p-9">
        <h2 id="shield-bell-h" className="title">
          Hedge <em>overnight</em>
        </h2>
        <Link href="/login" className={buttonClass("primary", "lg", "self-start")}>
          Sign in
        </Link>
      </Tile>
    );
  }
  return <BellShield />;
}

async function Accuracy() {
  await connection();
  // While a closure runs the Shield tile sits beside this one; when the market is open this tile spans the row.
  const wide = !currentClosure(new Date());
  return (
    <Tile col={wide ? 12 : 5} as="section" aria-labelledby="accuracy-h" className="gap-6">
      <h2 id="accuracy-h" className="headline">
        How the estimates did
      </h2>
      <BellAccuracy a={await bellAggregate()} layout={wide ? "row" : "stack"} />
    </Tile>
  );
}

async function MyReports() {
  await connection();
  const uid = await sessionUserId();
  if (!uid) return null;
  return (
    <Tile col={12} as="section" aria-labelledby="my-reports-h" className="gap-6">
      <h2 id="my-reports-h" className="headline">
        Your reports
      </h2>
      <BellReportCards cards={await bellReports(uid)} />
    </Tile>
  );
}

export default function BellPage() {
  return (
    <div className="p-3.5">
      <Bento>
        <Tile col={7} className="justify-between gap-8 p-9">
          <Suspense fallback={<Skeleton className="h-9 w-72" />}>
            <div className="self-start">
              <LiveStatus />
            </div>
          </Suspense>
          <h1 className="display-lg">
            Where will the stock <em>open</em>?
          </h1>
        </Tile>

        <h2 className="sr-only">Closure estimates</h2>
        <Suspense
          fallback={
            <>
              <Skeleton className="col-span-5 h-72 rounded-3xl" />
              <Skeleton className="col-span-6 h-80 rounded-3xl" />
              <Skeleton className="col-span-6 h-80 rounded-3xl" />
            </>
          }
        >
          <Board />
        </Suspense>

        <Suspense fallback={null}>
          <ShieldUntilBell />
        </Suspense>

        <Suspense fallback={<Skeleton className="col-span-5 h-56 rounded-3xl" />}>
          <Accuracy />
        </Suspense>

        <Suspense fallback={null}>
          <MyReports />
        </Suspense>
      </Bento>
    </div>
  );
}
