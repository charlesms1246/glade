import { connection } from "next/server";
import { Suspense } from "react";
import { requireUserId } from "@/lib/server/session";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { HomeView } from "./home-view";

async function Gate() {
  await connection();
  await requireUserId();
  return <HomeView />;
}

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <PageHeader label="Home" title="Welcome back" description="Your paper portfolio at live prices, and how much of it is protected." />
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
