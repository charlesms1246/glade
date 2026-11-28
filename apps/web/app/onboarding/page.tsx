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
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
      <div className="bg-dots flex min-h-[32rem] items-center justify-center rounded-3xl bg-forest-deep px-4 py-10 sm:py-16">
        <Suspense fallback={<Skeleton className="h-72 w-full max-w-md" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
