"use client";

import { qty, usd } from "@/lib/client/format";
import { usePoll } from "@/lib/client/use-poll";
import type { ActivityItem } from "@/lib/server/activity";

const FILLED = ["complete", "done"];
const NOT_PLACED = ["failed", "rejected", "failed_funding", "canceled"];

/** Small warning triangle: warnings are marked by shape, not color. */
export function WarnIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M8 1.75 15 14.25H1z" />
      <path d="M8 6.25v3.5M8 11.6v.4" strokeLinecap="round" />
    </svg>
  );
}

/** Live fill state of the orders `match` selects, from the shared stream; flips to the fill price once they fill. */
export function FillStatus({ match, expected }: { match: (it: ActivityItem) => boolean; expected: number }) {
  const { data } = usePoll<{ items: ActivityItem[] }>("/api/activity");
  const mine = data?.items.filter((it) => it.type === "order" && match(it)) ?? [];
  const filled = mine.filter((it) => FILLED.includes(it.status ?? ""));
  const failed = mine.filter((it) => NOT_PLACED.includes(it.status ?? ""));
  const box = "mt-4 rounded-2xl border bg-surface px-4 py-3 text-sm text-fg";
  if (failed.length > 0) {
    return (
      <p className={`${box} flex items-center gap-2 border-dashed border-fg/50 font-medium`} role="status">
        <WarnIcon />
        {failed.length} order{failed.length > 1 ? "s" : ""} not placed.
      </p>
    );
  }
  if (filled.length >= expected) {
    return (
      <div className={`${box} border-border`} role="status">
        <p className="label flex items-center gap-2">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
          Filled
        </p>
        <ul className="num mt-2 divide-y divide-border">
          {filled.map((it) => (
            <li key={it.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5">
              <span>
                Filled {it.fill?.qty ? qty(it.fill.qty) : ""}
                {it.fill?.price ? ` @ ${usd(it.fill.price)}` : ""}
              </span>
              {it.fill?.fee ? <span className="text-xs text-fg-soft">fee {usd(it.fill.fee, 4)}</span> : null}
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <p className={`${box} num flex items-center gap-2 border-border text-fg-soft`} role="status">
      <span aria-hidden className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />
      Waiting for fills: {filled.length} of {expected}
    </p>
  );
}
