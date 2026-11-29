import { connection } from "next/server";
import type { ReactNode } from "react";
import { requireUserId } from "@/lib/server/session";

/** Renders its children for a signed-in user; anyone else is redirected to /login. Wrap in <Suspense>. */
export async function RequireUser({ children }: { children: ReactNode }) {
  await connection();
  await requireUserId();
  return <>{children}</>;
}
