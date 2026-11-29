import "server-only";
import { schema } from "@glade/db";
import { gte, sql } from "drizzle-orm";
import { fail } from "./api";
import { db } from "./db";
import { clientIp, slidingWindow } from "./rate-limit";

const HOUR = 3_600_000;
const g = globalThis as unknown as { __gladeSignup?: Record<string, ReturnType<typeof slidingWindow>> };
g.__gladeSignup ??= { options: slidingWindow(5, HOUR), verify: slidingWindow(5, HOUR) };

/** A 429 response when this IP has started too many sign-ups this hour, else null. */
export function signupLimited(step: "options" | "verify", req: Request): Response | null {
  return g.__gladeSignup![step]!.allow(clientIp(req)) ? null : fail(429, "Too many sign-ups from this network. Try again in an hour.");
}

/** New accounts per hour across all server instances; the per-IP limit above is per instance only. */
const SIGNUPS_PER_HOUR_GLOBAL = 30;

/** A 429 response when the whole app has taken too many sign-ups in the last hour (counted in the database), else null. */
export async function globalSignupLimited(): Promise<Response | null> {
  const [r] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.appUsers)
    .where(gte(schema.appUsers.createdAt, new Date(Date.now() - HOUR)));
  return (r?.n ?? 0) >= SIGNUPS_PER_HOUR_GLOBAL ? fail(429, "Sign-ups are busy right now. Try again in an hour.") : null;
}
