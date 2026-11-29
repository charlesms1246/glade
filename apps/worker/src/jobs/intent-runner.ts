import { dec } from "@glade/shared";
import type { ExecResult, OrderRow } from "../executor/types";
import type { IntentRow } from "../policy/authorize";

export interface ClaimedIntent extends IntentRow {
  hedgeId: string | null;
  qtyUnit: "base" | "quote";
  reason: string;
}

export interface IntentRunnerDeps {
  /** Atomically move up to `limit` pending intents to executing and return them. */
  claim: (limit: number) => Promise<ClaimedIntent[]>;
  execute: (intent: ClaimedIntent) => Promise<ExecResult>;
  onResult: (intent: ClaimedIntent, result: ExecResult) => Promise<void>;
  /** The intent's order rows; used after a throw to tell whether an order may have reached the venue. */
  listOrders: (intentId: string) => Promise<OrderRow[]>;
  log?: (event: string, fields: Record<string, unknown>) => void;
}

// Statuses after which the order was (or may have been) sent to the venue for execution.
const MAYBE_LIVE = new Set<OrderRow["status"]>(["signed", "submitted", "unknown", "complete"]);

/**
 * Result for an execute() that threw. If an order may have reached the venue, the outcome is unknown and the
 * intent stays executing so the reconciler polls it; only an intent with nothing live is failed.
 */
async function afterThrow(deps: IntentRunnerDeps, intent: ClaimedIntent, reason: string): Promise<ExecResult> {
  let rows: OrderRow[];
  try {
    rows = await deps.listOrders(intent.id);
  } catch {
    // Cannot tell; the reconciler resolves it from the order rows later.
    return { outcome: "unknown", tmOrderId: "" };
  }
  const live = rows.find((r) => r.tmOrderId && MAYBE_LIVE.has(r.status));
  return live ? { outcome: "unknown", tmOrderId: live.tmOrderId! } : { outcome: "failed", reason };
}

/**
 * Executes claimed intents one at a time so a user's legs run in order. A thrown error fails the intent unless an
 * order may already be live, in which case it is left for the reconciler.
 */
export async function runPendingIntents(deps: IntentRunnerDeps, limit = 10): Promise<ExecResult[]> {
  const results: ExecResult[] = [];
  for (const intent of await deps.claim(limit)) {
    let result: ExecResult;
    try {
      result = await deps.execute(intent);
    } catch (e) {
      deps.log?.("intent_error", { intentId: intent.id, error: String(e).slice(0, 300) });
      result = await afterThrow(deps, intent, String(e).slice(0, 300));
    }
    await deps.onResult(intent, result);
    results.push(result);
  }
  return results;
}

/** Drains the pending queue within one tick, still one intent at a time, up to `cap` intents. */
export async function runIntentsUntilEmpty(deps: IntentRunnerDeps, cap = 20): Promise<ExecResult[]> {
  const results: ExecResult[] = [];
  while (results.length < cap) {
    const done = await runPendingIntents(deps, 1);
    if (done.length === 0) break;
    results.push(...done);
  }
  return results;
}

/** One plain-English line for the activity log. */
export function explainResult(i: ClaimedIntent, r: ExecResult): string {
  const num = (v: string, dp: number) => dec(v).toDecimalPlaces(dp).toString();
  const what = `${i.kind.replace("_", " ")} ${i.side} ${num(i.qty, 6)}${i.qtyUnit === "quote" ? " USD" : ""}${i.reduceOnly ? " (reduce-only)" : ""}`;
  switch (r.outcome) {
    case "complete":
      return `Filled: ${what}${r.row.avgPrice ? ` at ${num(r.row.avgPrice, 4)}` : ""}${r.row.fee ? `, fee ${num(r.row.fee, 4)}` : ""}. ${i.reason}`;
    case "rejected":
      return `Not placed: ${what}. Blocked by policy: ${r.reasons.join("; ")}.`;
    case "failed":
      return `Failed: ${what}. ${r.reason}.`;
    case "unknown":
      return `Submitted ${what}; the result is not confirmed yet and will be reconciled.`;
  }
}
