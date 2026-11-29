import { z } from "zod";
import { fail, json, withUser } from "@/lib/server/api";
import { readJson } from "@/lib/server/body";
import { buildSellPlan } from "@/lib/server/buy";
import { planLimited } from "@/lib/server/plan-limit";
import { offerPlan } from "@/lib/server/plans";

const body = z.object({
  symbol: z.string().min(1).max(20),
  qty: z.string().regex(/^\d{1,9}(\.\d{1,8})?$/, "Enter a number of shares, e.g. 1.5."),
});

export async function POST(req: Request) {
  return withUser(async (uid) => {
    const limited = planLimited(uid);
    if (limited) return limited;
    const parsed = body.safeParse(await readJson(req));
    if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? "Invalid request.");
    const r = await buildSellPlan(uid, parsed.data.symbol, parsed.data.qty);
    if ("error" in r) return fail(422, r.error);
    return json(await offerPlan(r.plan));
  });
}
