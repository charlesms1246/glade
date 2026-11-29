import "server-only";
import { fail } from "./api";
import { slidingWindow } from "./rate-limit";

// Plan routes read live prices and the paper venue on every call, so each user gets a modest budget.
const PLANS_PER_MINUTE = 20;
const g = globalThis as unknown as { __gladePlanLimit?: ReturnType<typeof slidingWindow> };
g.__gladePlanLimit ??= slidingWindow(PLANS_PER_MINUTE, 60_000);

/** A 429 response when this user has asked for too many plans or offers this minute, else null. */
export function planLimited(userId: string): Response | null {
  return g.__gladePlanLimit!.allow(userId) ? null : fail(429, "Too many requests. Wait a minute and try again.");
}
