import { json, withUser } from "@/lib/server/api";
import { listStocks, searchStocks } from "@/lib/server/market";

/** Without `q`: every listed stock, for the client to filter. With `q`: matches only. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return withUser(async () => json({ results: q.trim() ? await searchStocks(q) : await listStocks() }));
}
