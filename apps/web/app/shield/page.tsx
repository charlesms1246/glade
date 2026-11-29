import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUserId } from "@/lib/server/session";
import { ShieldFlow } from "./shield-flow";

async function Gate() {
  await connection();
  await requireUserId();
  return <ShieldFlow />;
}

export default function ShieldPage() {
  return (
    <div className="p-3.5">
      <PageHeader title={<>Hedge your <em>holdings</em></>} />
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-3xl" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
