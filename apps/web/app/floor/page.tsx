import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUserId } from "@/lib/server/session";
import { FloorFlow } from "./floor-flow";

async function Gate() {
  await connection();
  await requireUserId();
  return <FloorFlow />;
}

export default function FloorPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-10 sm:py-14">
      <PageHeader
        label="02 · Floor"
        title="Floor"
        description="Sign a mandate once. Glade then adjusts a short hedge on your behalf to keep your equity above a target you choose, within limits your passkey signed."
      />
      <div className="mt-8 sm:mt-10">
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
