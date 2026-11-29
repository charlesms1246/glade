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
    <div className="p-3.5">
      <PageHeader
        title={
          <>
            Your <em>activity</em>
          </>
        }
      />
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
