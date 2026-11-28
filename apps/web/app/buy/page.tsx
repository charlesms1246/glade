import { connection } from "next/server";
import { Suspense } from "react";
import { requireUserId } from "@/lib/server/session";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { BuyFlow } from "./buy-flow";

async function Gate() {
  await connection();
  await requireUserId();
  return <BuyFlow />;
}

export default function BuyPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <PageHeader label="Buy" title="Buy a stock" description="Pick a tokenized US stock and an amount. You see the live price and costs before you approve." />
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
