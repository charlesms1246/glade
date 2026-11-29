import { generateSignerKeyPair } from "@glade/stamp";
import { createTmClient, TokenManager } from "@glade/tm-client";
import { describe, expect, it } from "vitest";
import { createExecutor } from "./executor";
import { memoryRepo } from "./memory-repo";
import type { ExecIntent, ExecutorConfig } from "./types";

const signer = generateSignerKeyPair();
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = `${enc({})}.${enc({ tm: { organization_id: "org" } })}.x`;
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

type Route = (body: unknown) => Response;

function harness(routes: Record<string, Route>, config: Partial<ExecutorConfig> = {}) {
  const calls: { key: string; body: unknown; onBehalfOf: string | null }[] = [];
  const fetchFn = (async (input: Request) => {
    const url = new URL(input.url);
    const key = `${input.method} ${url.pathname.replace("/v1/gateway", "")}`;
    const text = input.method === "GET" ? "" : await input.text();
    const body = text ? JSON.parse(text) : undefined;
    calls.push({ key, body, onBehalfOf: input.headers.get("TM-On-Behalf-Of") });
    const r = routes[key];
    return r ? r(body) : json(404, { type: "not_found", message: key, request_id: "x" });
  }) as typeof fetch;
  const tokens = new TokenManager(async () => ({ accessToken: jwt, expiresAt: Infinity, claims: { organizationId: "org", role: undefined } }));
  const tm = createTmClient({ restBase: "https://tm.test", tokens, fetch: fetchFn, sleep: async () => {} });
  const mem = memoryRepo();
  let t = 0;
  const authorizeCalls: string[] = [];
  let allow = true;
  const exec = createExecutor(tm, {
    repo: mem.repo,
    authorize: async (i) => (authorizeCalls.push(i.id), allow ? { ok: true } : { ok: false, reasons: ["no active mandate"] }),
    signerFor: async () => signer,
    config: { venue: "uat", tmEnv: "uat", maxOrderUsd: "20", pollIntervalMs: 2000, pollTimeoutMs: 10_000, ...config },
    now: () => t,
    sleep: async (ms) => void (t += ms),
  });
  return { exec, calls, mem, authorizeCalls, deny: () => (allow = false), count: (k: string) => calls.filter((c) => c.key === k).length };
}

const intent: ExecIntent = {
  id: "i1",
  userId: "app-u1",
  venueUserId: "tm-u1",
  assetId: "perp-sp500",
  side: "sell",
  qty: "0.002",
  qtyUnit: "base",
  leverage: 2,
  reduceOnly: false,
  notionalUsd: "12",
  venue: "defi",
};

const created = (id = "o1", payloads = [{ digest: "d", payload: "tx-bytes\n" }]) => () => json(201, { order_id: id, status: "initialized", payloads });
const complete = () => json(200, { order_id: "o1", status: "complete", executed_qty: "0.002", executed_vwap: "6000", fee: "0.01", explorer_url: "https://explorer/x" });

describe("Executor", () => {
  it("creates, stamps exactly the returned payloads, executes and records the fill", async () => {
    const h = harness({ "POST /orders": created(), "POST /orders/o1/execute": () => json(200, { status: "pending" }), "GET /orders/o1": complete });
    const r = await h.exec.execute(intent);
    expect(r.outcome).toBe("complete");
    const exe = h.calls.find((c) => c.key === "POST /orders/o1/execute")!;
    const sigs = (exe.body as { signatures: string[]; auth_type: string });
    expect(sigs.auth_type).toBe("api_key");
    expect(sigs.signatures).toHaveLength(1);
    const env = JSON.parse(Buffer.from(sigs.signatures[0]!, "base64url").toString());
    expect(env.scheme).toBe("SIGNATURE_SCHEME_TK_API_P256");
    expect(h.calls.every((c) => c.onBehalfOf === "tm-u1")).toBe(true);
    expect(h.mem.intents.get("i1")).toBe("done");
    expect([...h.mem.orders.values()][0]).toMatchObject({ status: "complete", explorerUrl: "https://explorer/x", fee: "0.01" });
    const order = h.calls.find((c) => c.key === "POST /orders")!.body as Record<string, unknown>;
    expect(order).toMatchObject({ side: "sell", type: "market", leverage: 2, venue: "defi" });
    expect(order).not.toHaveProperty("reduce_only");
  });

  it("treats 201 with an empty order_id as no order and reports quote issues", async () => {
    const h = harness({ "POST /orders": () => json(201, { order_id: "", quote: { issues: ["insufficient_balance"] } }) });
    const r = await h.exec.execute(intent);
    expect(r).toMatchObject({ outcome: "failed" });
    expect((r as { reason: string }).reason).toContain("insufficient_balance");
    expect(h.count("POST /orders/o1/execute")).toBe(0);
  });

  it("polls without signing when payloads are empty", async () => {
    const h = harness({ "POST /orders": created("o1", []), "GET /orders/o1": complete });
    expect((await h.exec.execute(intent)).outcome).toBe("complete");
    expect(h.count("POST /orders/o1/execute")).toBe(0);
  });

  it("recreates the order once after 422 quote_stale", async () => {
    let n = 0;
    const h = harness({
      "POST /orders": () => json(201, { order_id: ++n === 1 ? "o1" : "o2", payloads: [{ digest: "d", payload: "p\n" }] }),
      "POST /orders/o1/execute": () => json(422, { type: "failed_precondition", code: "quote_stale", message: "stale", request_id: "r" }),
      "POST /orders/o2/execute": () => json(200, {}),
      "GET /orders/o2": () => json(200, { status: "complete" }),
    });
    expect((await h.exec.execute(intent)).outcome).toBe("complete");
    expect(h.count("POST /orders")).toBe(2);
    expect([...h.mem.orders.values()].map((o) => [o.attempt, o.status])).toEqual([[1, "failed"], [2, "complete"]]);
  });

  it("gives up after a second quote_stale", async () => {
    let n = 0;
    const h = harness({
      "POST /orders": () => json(201, { order_id: `o${++n}`, payloads: [{ digest: "d", payload: "p\n" }] }),
      "POST /orders/o1/execute": () => json(422, { type: "failed_precondition", code: "quote_stale", message: "", request_id: "r" }),
      "POST /orders/o2/execute": () => json(422, { type: "failed_precondition", code: "quote_stale", message: "", request_id: "r" }),
    });
    expect(await h.exec.execute(intent)).toMatchObject({ outcome: "failed", reason: "quote stale after retry" });
    expect(h.count("POST /orders")).toBe(2);
  });

  it("polls on 409 already_submitted and never re-executes", async () => {
    const h = harness({
      "POST /orders": created(),
      "POST /orders/o1/execute": () => json(409, { type: "conflict", code: "already_submitted", message: "", request_id: "r" }),
      "GET /orders/o1": complete,
    });
    expect((await h.exec.execute(intent)).outcome).toBe("complete");
    expect(h.count("POST /orders/o1/execute")).toBe(1);
  });

  it("resumes after a crash mid-flow by polling, without creating or executing again", async () => {
    const h = harness({ "GET /orders/o1": complete });
    await h.mem.repo.insertOrder({ intentId: "i1", attempt: 1, tmOrderId: "o1", status: "signed" });
    expect((await h.exec.execute(intent)).outcome).toBe("complete");
    expect(h.count("POST /orders")).toBe(0);
    expect(h.count("POST /orders/o1/execute")).toBe(0);
  });

  it("is idempotent once complete", async () => {
    const h = harness({ "POST /orders": created(), "POST /orders/o1/execute": () => json(200, {}), "GET /orders/o1": complete });
    await h.exec.execute(intent);
    const before = h.calls.length;
    expect((await h.exec.execute(intent)).outcome).toBe("complete");
    expect(h.calls.length).toBe(before);
  });

  it("fails at once on a definitive 4xx from execute, without polling", async () => {
    for (const [status, code] of [[400, "invalid_request"], [401, "invalid_signature"], [422, "insufficient_balance"]] as const) {
      const h = harness({ "POST /orders": created(), "POST /orders/o1/execute": () => json(status, { type: "x", code, request_id: "r" }), "GET /orders/o1": complete });
      const r = await h.exec.execute(intent);
      expect(r).toMatchObject({ outcome: "failed" });
      expect(h.count("GET /orders/o1")).toBe(0);
      expect(h.count("POST /orders")).toBe(1);
      expect(h.mem.intents.get("i1")).toBe("failed");
      expect([...h.mem.orders.values()][0]!.status).toBe("failed");
    }
  });

  it("polls after a 503 on execute, since the order may be live", async () => {
    const h = harness({ "POST /orders": created(), "POST /orders/o1/execute": () => json(503, { type: "unavailable", request_id: "r" }), "GET /orders/o1": complete });
    expect((await h.exec.execute(intent)).outcome).toBe("complete");
    expect(h.count("POST /orders")).toBe(1);
  });

  it("marks the intent done when it crashed after recording the fill", async () => {
    const h = harness({});
    await h.mem.repo.insertOrder({ intentId: "i1", attempt: 1, tmOrderId: "o1", status: "complete" });
    await h.mem.repo.setIntentStatus("i1", "executing");
    expect(await h.exec.execute(intent)).toMatchObject({ outcome: "complete", tmOrderId: "o1" });
    expect(h.mem.intents.get("i1")).toBe("done");
    expect(h.calls).toHaveLength(0);
  });

  it("on resume after a final failed order, closes the intent instead of trying again", async () => {
    const h = harness({ "POST /orders": created() });
    await h.mem.repo.insertOrder({ intentId: "i1", attempt: 1, tmOrderId: "o1", status: "failed", raw: { status: "failed", failure_reason: "margin" } });
    expect(await h.exec.execute(intent)).toMatchObject({ outcome: "failed" });
    expect(h.mem.intents.get("i1")).toBe("failed");
    expect(h.count("POST /orders")).toBe(0);
  });

  it("on resume after quote_stale, recreates only within the total attempt budget", async () => {
    const stale = { error: { type: "failed_precondition", code: "quote_stale" } };
    const h = harness({ "POST /orders": created("o3"), "POST /orders/o3/execute": () => json(200, {}), "GET /orders/o3": complete });
    await h.mem.repo.insertOrder({ intentId: "i1", attempt: 1, tmOrderId: "o1", status: "failed", raw: stale });
    await h.mem.repo.insertOrder({ intentId: "i1", attempt: 2, tmOrderId: "o2", status: "failed", raw: stale });
    expect(await h.exec.execute(intent)).toEqual({ outcome: "failed", reason: "quote stale after retry" });
    expect(h.count("POST /orders")).toBe(0);

    const h2 = harness({ "POST /orders": created("o3"), "POST /orders/o3/execute": () => json(200, {}), "GET /orders/o3": complete });
    await h2.mem.repo.insertOrder({ intentId: "i1", attempt: 1, tmOrderId: "o1", status: "failed", raw: stale });
    expect((await h2.exec.execute(intent)).outcome).toBe("complete");
    expect(h2.count("POST /orders")).toBe(1);
  });

  it("hands an unresolved order to the reconciler after the poll timeout", async () => {
    const h = harness({ "POST /orders": created(), "POST /orders/o1/execute": () => json(200, {}), "GET /orders/o1": () => json(200, { status: "pending" }) });
    expect(await h.exec.execute(intent)).toEqual({ outcome: "unknown", tmOrderId: "o1" });
    expect([...h.mem.orders.values()][0]!.status).toBe("unknown");
  });

  it("retires an order True Markets still reports initialized after the quote TTL, instead of leaving it unknown", async () => {
    let n = 0;
    const h = harness({
      "POST /orders": () => json(201, { order_id: `o${++n}`, status: "initialized", payloads: [{ digest: "d", payload: "p\n" }] }),
      "POST /orders/o1/execute": () => json(200, {}),
      "POST /orders/o2/execute": () => json(200, {}),
      "GET /orders/o1": () => json(200, { status: "initialized" }),
      "GET /orders/o2": () => json(200, { status: "initialized" }),
      "POST /orders/o1/cancel": () => json(200, { order_id: "o1", status: "canceled" }),
      "POST /orders/o2/cancel": () => json(200, { order_id: "o2", status: "canceled" }),
    });
    expect(await h.exec.execute(intent)).toEqual({ outcome: "failed", reason: "order was never executed" });
    expect([...h.mem.orders.values()].map((o) => o.status)).toEqual(["failed", "failed"]);
    expect(h.mem.intents.get("i1")).toBe("failed");
    expect(h.count("POST /orders/o1/cancel")).toBe(1);
  });

  it("does not create a new order when cancelling a never-executed one fails and it is still live", async () => {
    const h = harness({
      "POST /orders": created(),
      "POST /orders/o1/execute": () => json(200, {}),
      "GET /orders/o1": () => json(200, { status: "initialized" }),
      "POST /orders/o1/cancel": () => json(500, { type: "internal", request_id: "r" }),
    });
    expect(await h.exec.execute(intent)).toEqual({ outcome: "unknown", tmOrderId: "o1" });
    expect(h.count("POST /orders")).toBe(1);
    expect([...h.mem.orders.values()][0]!.status).toBe("unknown");
  });

  it("records the fill when a failed cancel finds the order complete", async () => {
    let filled = false;
    const h = harness({
      "POST /orders": created(),
      "POST /orders/o1/execute": () => json(200, {}),
      "GET /orders/o1": () => (filled ? complete() : json(200, { status: "initialized" })),
      "POST /orders/o1/cancel": () => ((filled = true), json(409, { type: "conflict", code: "not_cancelable", request_id: "r" })),
    });
    expect((await h.exec.execute(intent)).outcome).toBe("complete");
    expect(h.count("POST /orders")).toBe(1);
    expect(h.mem.intents.get("i1")).toBe("done");
  });

  it("refuses to sign when the policy check fails", async () => {
    const h = harness({ "POST /orders": created() });
    h.deny();
    expect(await h.exec.execute(intent)).toEqual({ outcome: "rejected", reasons: ["no active mandate"] });
    expect(h.calls).toHaveLength(0);
  });

  it("re-checks policy right before stamping", async () => {
    const h = harness({ "POST /orders": created() });
    const exec = h.exec;
    let calls = 0;
    // Allow the first check, deny the second (e.g. kill switch flipped mid-flow).
    h.authorizeCalls.length = 0;
    const origPush = h.authorizeCalls.push.bind(h.authorizeCalls);
    h.authorizeCalls.push = (...a: string[]) => (++calls === 2 && h.deny(), origPush(...a));
    expect(await exec.execute(intent)).toMatchObject({ outcome: "rejected" });
    expect(h.count("POST /orders/o1/execute")).toBe(0);
  });

  describe("production guard", () => {
    it("never places a production order, whatever the size", async () => {
      for (const notionalUsd of ["0.01", "12", "1000"]) {
        const h = harness({ "POST /orders": created() }, { tmEnv: "prod" });
        const r = await h.exec.execute({ ...intent, notionalUsd });
        expect(r).toEqual({ outcome: "rejected", reasons: ["production orders are never placed (no real money)"] });
        expect(h.calls).toHaveLength(0);
        expect(h.authorizeCalls).toHaveLength(0);
      }
    });
    it("rejects a real True Markets client under prod even when config says paper", async () => {
      const h = harness({ "POST /orders": created() }, { tmEnv: "prod", venue: "paper" });
      expect(await h.exec.execute(intent)).toMatchObject({ outcome: "rejected" });
      expect(h.calls).toHaveLength(0);
      expect(h.authorizeCalls).toHaveLength(0);
    });
    it("rejects a real True Markets client on UAT when config says paper", async () => {
      const h = harness({ "POST /orders": created() }, { venue: "paper" });
      expect(await h.exec.execute(intent)).toEqual({ outcome: "rejected", reasons: ["config says paper but the venue is not the paper venue"] });
      expect(h.calls).toHaveLength(0);
    });
    it("enforces MAX_ORDER_USD on UAT too", async () => {
      const h = harness({ "POST /orders": created() }, { maxOrderUsd: "10" });
      expect(await h.exec.execute(intent)).toMatchObject({ outcome: "rejected" });
      expect(h.calls).toHaveLength(0);
    });
    it("lets a reduce-only buy above MAX_ORDER_USD through the guard, but never in production", async () => {
      const close = { ...intent, side: "buy" as const, reduceOnly: true, leverage: null, notionalUsd: "5000" };
      const h = harness({ "POST /orders": created(), "POST /orders/o1/execute": () => json(200, {}), "GET /orders/o1": complete }, { maxOrderUsd: "10" });
      expect((await h.exec.execute(close)).outcome).toBe("complete");
      expect((h.calls.find((c) => c.key === "POST /orders")!.body as Record<string, unknown>).reduce_only).toBe(true);
      const p = harness({ "POST /orders": created() }, { maxOrderUsd: "10", tmEnv: "prod" });
      expect(await p.exec.execute(close)).toEqual({ outcome: "rejected", reasons: ["production orders are never placed (no real money)"] });
      expect(p.calls).toHaveLength(0);
      const sell = harness({ "POST /orders": created() }, { maxOrderUsd: "10" });
      expect(await sell.exec.execute({ ...close, side: "sell" })).toMatchObject({ outcome: "rejected" });
    });
  });
});
