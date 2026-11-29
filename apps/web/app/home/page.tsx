import { schema } from "@glade/db";
import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/server/db";
import { requireUserId } from "@/lib/server/session";
import { HomeView } from "./home-view";
import { NamePrompt } from "./name-prompt";

async function Greeting() {
  await connection();
  const uid = await requireUserId();
  const [u] = await db().select({ name: schema.appUsers.displayName }).from(schema.appUsers).where(eq(schema.appUsers.id, uid));
  const first = u?.name?.trim().split(/\s+/)[0];
  return (
    <>
      <PageHeader
        title={
          first ? (
            <>
              Welcome back, <em>{first}</em>
            </>
          ) : (
            "Welcome back"
          )
        }
      />
      {!first && (
        <div className="px-2">
          <NamePrompt />
        </div>
      )}
    </>
  );
}

async function Gate() {
  await connection();
  await requireUserId();
  return <HomeView />;
}

export default function HomePage() {
  return (
    <div className="p-3.5">
      <Suspense fallback={<Skeleton className="mx-2 mt-4 h-12 w-80" />}>
        <Greeting />
      </Suspense>
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-3xl" />}>
          <Gate />
        </Suspense>
      </div>
    </div>
  );
}
