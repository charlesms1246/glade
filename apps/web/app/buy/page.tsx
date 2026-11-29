import { connection } from "next/server";
import { Suspense } from "react";
import { requireUserId } from "@/lib/server/session";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { TradeTabs } from "./trade-tabs";

async function Gate() {
  await connection();
  await requireUserId();
  return <TradeTabs />;
}

export default function BuyPage() {
  return (
    <div className="p-3.5">
      <PageHeader
        title={
          <>
            Buy or <em>sell</em>
          </>
        }
      />
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-3xl" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
