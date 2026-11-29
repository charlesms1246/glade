import { schema } from "@glade/db";
import { eq } from "drizzle-orm";
import { fail, json, withUser } from "@/lib/server/api";
import { readJson } from "@/lib/server/body";
import { db } from "@/lib/server/db";

/** Set the signed-in user's display name. */
export async function POST(req: Request) {
  return withUser(async (uid) => {
    const body = await readJson<{ name?: unknown }>(req);
    const name = typeof body?.name === "string" ? body.name.trim().slice(0, 40) : "";
    if (!name) return fail(400, "Enter a name.");
    await db().update(schema.appUsers).set({ displayName: name }).where(eq(schema.appUsers.id, uid));
    return json({ ok: true, name });
  });
}
