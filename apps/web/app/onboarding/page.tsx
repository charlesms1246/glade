import { connection } from "next/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUserId } from "@/lib/server/session";
import { OnboardingStatus } from "./onboarding-status";

async function Gate() {
  await connection();
  await requireUserId();
  return <OnboardingStatus />;
}

export default function OnboardingPage() {
  return (
    <div className="p-3.5">
      <div className="relative flex min-h-[44rem] items-center justify-center overflow-hidden rounded-[2rem] bg-raised px-10 py-16">
        <Suspense fallback={<Skeleton className="relative h-80 w-full max-w-md rounded-3xl" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
