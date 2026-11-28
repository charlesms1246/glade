"use client";

import type { ReactNode } from "react";
import { Pill } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { qty, usd } from "@/lib/client/format";
import { usePoll } from "@/lib/client/use-poll";
import type { ActivityItem } from "@/lib/server/activity";

type Tone = "neutral" | "forest" | "moss" | "rose" | "outline";
const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Queued", tone: "neutral" },
  executing: { label: "Placing", tone: "moss" },
  created: { label: "Placing", tone: "moss" },
  signed: { label: "Placing", tone: "moss" },
  submitted: { label: "Submitted", tone: "moss" },
  complete: { label: "Filled", tone: "forest" },
  done: { label: "Done", tone: "forest" },
  canceled: { label: "Canceled", tone: "outline" },
  rejected: { label: "Not placed", tone: "rose" },
  failed: { label: "Failed", tone: "rose" },
  failed_funding: { label: "Not enough funds", tone: "rose" },
  unknown: { label: "Checking", tone: "neutral" },
};

const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { timeStyle: "short" });
const dayKey = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "numeric", day: "numeric" });
function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (dayKey(iso) === dayKey(today.toISOString())) return "Today";
  if (dayKey(iso) === dayKey(yest.toISOString())) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

const iconPath: Record<string, ReactNode> = {
  order: <path d="M4 12h12m0 0-4-4m4 4-4 4M20 5v14" />,
  decision: <path d="M12 3v3m0 12v3M5 12H2m20 0h-3M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />,
};
function KindIcon({ kind, failed }: { kind: ActivityItem["type"]; failed: boolean }) {
  return (
    <span aria-hidden className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${failed ? "bg-rose/10 text-rose" : kind === "order" ? "bg-forest/10 text-forest" : "bg-sand text-ink-soft"}`}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        {iconPath[kind]}
      </svg>
    </span>
  );
}

function Entry({ it }: { it: ActivityItem }) {
  const s = it.status ? (STATUS[it.status] ?? { label: it.status, tone: "neutral" as Tone }) : null;
  return (
    <div className="flex gap-3">
      <KindIcon kind={it.type} failed={s?.tone === "rose"} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="font-medium first-letter:uppercase">{it.title}</p>
          <div className="flex items-center gap-2">
            {s && <Pill tone={s.tone}>{s.label}</Pill>}
            <time className="num text-xs text-ink-soft" dateTime={it.at}>
              {time(it.at)}
            </time>
          </div>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-ink-soft">{it.explanation}</p>
        {it.fill?.qty && (
          <p className="num mt-1.5 text-xs text-ink-soft">
            Filled {qty(it.fill.qty)}
            {it.fill.price ? ` @ ${usd(it.fill.price)}` : ""}
            {it.fill.fee ? ` · fee ${usd(it.fill.fee, 4)}` : ""}
            {it.fill.explorerUrl && (
              <>
                {" · "}
                <a href={it.fill.explorerUrl} target="_blank" rel="noreferrer" className="text-forest underline">
                  receipt
                </a>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}

/** Items of one day, with legs of the same plan (shared hedgeId) folded into one group. */
function groupByPlan(items: ActivityItem[]) {
  const out: { key: string; hedgeId: string | null; items: ActivityItem[] }[] = [];
  const seen = new Map<string, (typeof out)[number]>();
  for (const it of items) {
    if (!it.hedgeId) {
      out.push({ key: it.id, hedgeId: null, items: [it] });
      continue;
    }
    const g = seen.get(it.hedgeId);
    if (g) g.items.push(it);
    else {
      const n = { key: it.id, hedgeId: it.hedgeId, items: [it] };
      seen.set(it.hedgeId, n);
      out.push(n);
    }
  }
  return out;
}

export function ActivityFeed() {
  const { data, error } = usePoll<{ items: ActivityItem[] }>("/api/activity");
  if (!data) {
    return error ? (
      <p role="alert" className="rounded-2xl bg-sand p-6 text-rose">
        {error}
      </p>
    ) : (
      <div className="space-y-3" aria-busy="true" aria-label="Loading activity">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-20 w-full rounded-2xl" />
        ))}
      </div>
    );
  }
  if (data.items.length === 0) {
    return (
      <EmptyState
        title="Nothing here yet"
        action={
          <Button href="/buy" variant="secondary">
            Buy a stock
          </Button>
        }
      >
        Orders you approve and decisions Glade&apos;s engine makes appear here, in plain English.
      </EmptyState>
    );
  }

  const days: { key: string; label: string; items: ActivityItem[] }[] = [];
  for (const it of data.items) {
    const k = dayKey(it.at);
    const last = days.at(-1);
    if (last?.key === k) last.items.push(it);
    else days.push({ key: k, label: dayLabel(it.at), items: [it] });
  }

  return (
    <div className="space-y-8">
      {days.map((d) => (
        <section key={d.key} aria-labelledby={`day-${d.key.replace(/\W/g, "-")}`}>
          <h2 id={`day-${d.key.replace(/\W/g, "-")}`} className="label mb-3">
            {d.label}
          </h2>
          <Card padded={false}>
            <ol className="divide-y divide-border">
              {groupByPlan(d.items).map((g) => (
                <li key={g.key} className="px-4 py-4 sm:px-5">
                  {g.items.length > 1 && <p className="label mb-3">Hedge plan · {g.items.length} legs</p>}
                  <ul className={g.items.length > 1 ? "space-y-4 border-l-2 border-border pl-4" : ""}>
                    {g.items.map((it) => (
                      <li key={it.id}>
                        <Entry it={it} />
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </Card>
        </section>
      ))}
    </div>
  );
}
