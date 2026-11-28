import { connection } from "next/server";
import { Suspense } from "react";
import { requireUserId } from "@/lib/server/session";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { ActivityFeed } from "./activity-feed";

async function Gate() {
  await connection();
  await requireUserId();
  return <ActivityFeed />;
}

export default function ActivityPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <PageHeader label="Activity" title="Activity" description="Every order you approved and every decision Glade's engine made, in plain English." />
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-40 w-full" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
