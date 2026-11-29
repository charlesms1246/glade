import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { sessionUserId } from "@/lib/server/session";
import { AuthPanel } from "./auth-panel";

/** Already signed in: go to the app instead of showing the sign-in card. */
async function SignedOutOnly() {
  await connection();
  if (await sessionUserId()) redirect("/home");
  return <AuthPanel />;
}

export default function LoginPage() {
  return (
    <div className="flex min-h-[calc(100svh-5rem)] items-center justify-center p-3.5">
      <Suspense fallback={null}>
        <SignedOutOnly />
      </Suspense>
    </div>
  );
}
