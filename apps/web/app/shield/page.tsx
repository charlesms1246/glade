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
    <div className="mx-auto max-w-6xl px-6 py-10 sm:py-14">
      <PageHeader
        label="01 · Shield"
        title="Shield"
        description="Offset part of your stock exposure with a short perpetual. You see every leg, its margin, liquidation estimate, funding and fees before you approve with your passkey."
      />
      <div className="mt-8 sm:mt-10">
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
