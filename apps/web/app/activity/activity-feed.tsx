"use client";

import type { ReactNode } from "react";
import { Pill } from "@/components/ui/badge";
import { Bento, Tile } from "@/components/ui/bento";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { qty, usd } from "@/lib/client/format";
import { usePoll } from "@/lib/client/use-poll";
import type { ActivityItem } from "@/lib/server/activity";

type Tone = "neutral" | "accent" | "soft" | "alert" | "outline";
const STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Queued", tone: "neutral" },
  executing: { label: "Placing", tone: "soft" },
  created: { label: "Placing", tone: "soft" },
  signed: { label: "Placing", tone: "soft" },
  submitted: { label: "Submitted", tone: "soft" },
  complete: { label: "Filled", tone: "accent" },
  done: { label: "Done", tone: "accent" },
  canceled: { label: "Canceled", tone: "outline" },
  rejected: { label: "Not placed", tone: "alert" },
  failed: { label: "Failed", tone: "alert" },
  failed_funding: { label: "Not enough funds", tone: "alert" },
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
  failed: <path d="M12 7v6m0 4v.01" />,
};
/** Round kind marker on the timeline. Orders that were not placed get a dashed ring and a "!" so it reads without color. */
function KindIcon({ kind, failed }: { kind: ActivityItem["type"]; failed: boolean }) {
  return (
    <span
      aria-hidden
      className={`relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
        failed ? "border-[1.5px] border-dashed border-fg/60 bg-surface text-alert" : kind === "order" ? "bg-raised text-fg" : "bg-raised text-fg-soft"
      }`}
    >
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth={failed ? 2.25 : 1.75} strokeLinecap="round" strokeLinejoin="round">
        {iconPath[failed ? "failed" : kind]}
      </svg>
    </span>
  );
}

function Entry({ it, last }: { it: ActivityItem; last: boolean }) {
  const s = it.status ? (STATUS[it.status] ?? { label: it.status, tone: "neutral" as Tone }) : null;
  return (
    <div className="grid grid-cols-[4.5rem_2.25rem_1fr] gap-x-4">
      <time className="num pt-2 text-right text-xs text-fg-soft" dateTime={it.at}>
        {time(it.at)}
      </time>
      <div className="relative flex justify-center">
        <KindIcon kind={it.type} failed={s?.tone === "alert"} />
        {!last && <span aria-hidden className="absolute bottom-0 top-9 w-px bg-line" />}
      </div>
      <div className="min-w-0 pb-5 pt-1.5">
        <div className="flex items-baseline justify-between gap-x-4">
          <p className="font-medium first-letter:uppercase">{it.title}</p>
          {s && <Pill tone={s.tone}>{s.label}</Pill>}
        </div>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-fg-soft">{it.explanation}</p>
        {it.fill?.qty && (
          <p className="num mt-2 inline-flex flex-wrap items-center gap-x-1 rounded-full bg-raised px-3 py-1 text-xs text-fg-soft">
            Filled {qty(it.fill.qty)}
            {it.fill.price ? ` @ ${usd(it.fill.price)}` : ""}
            {it.fill.fee ? ` · fee ${usd(it.fill.fee, 4)}` : ""}
            {it.fill.explorerUrl && (
              <>
                {" · "}
                <a href={it.fill.explorerUrl} target="_blank" rel="noreferrer" className="text-accent-ink underline underline-offset-2">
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
      <Tile col={12} tone="sunken" role="alert" className="text-alert">
        {error}
      </Tile>
    ) : (
      <Bento aria-busy="true" aria-label="Loading activity">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="col-span-3 h-36 rounded-3xl" />
        ))}
        <Skeleton className="col-span-12 h-96 rounded-3xl" />
      </Bento>
    );
  }
  if (data.items.length === 0) {
    return (
      <Bento>
        <Tile col={12}>
          <EmptyState
            title="Nothing here yet"
            action={
              <Button href="/buy" variant="secondary">
                Buy a stock
              </Button>
            }
          />
        </Tile>
      </Bento>
    );
  }

  const days: { key: string; label: string; items: ActivityItem[] }[] = [];
  for (const it of data.items) {
    const k = dayKey(it.at);
    const last = days.at(-1);
    if (last?.key === k) last.items.push(it);
    else days.push({ key: k, label: dayLabel(it.at), items: [it] });
  }

  const orders = data.items.filter((it) => it.type === "order");
  const tone = (it: ActivityItem) => (it.status ? STATUS[it.status]?.tone : undefined);
  const stats = [
    { label: "Orders", n: orders.length },
    { label: "Filled", n: orders.filter((it) => it.status === "complete" || it.status === "done").length },
    { label: "Not placed", n: orders.filter((it) => tone(it) === "alert").length },
    { label: "Engine decisions", n: data.items.length - orders.length },
  ];

  return (
    <Bento>
      <h2 className="sr-only">Summary</h2>
      {stats.map((st) => (
        <Tile key={st.label} col={3}>
          <p className="label">{st.label}</p>
          <p className="hero-num mt-auto pt-8 text-5xl">{st.n.toLocaleString("en-US")}</p>
        </Tile>
      ))}

      <div className="col-span-12 flex flex-col gap-4">
        {days.map((d) => {
          const hid = `day-${d.key.replace(/\W/g, "-")}`;
          return (
            <Tile key={d.key} as="section" aria-labelledby={hid} col={12}>
              <div className="flex items-baseline justify-between gap-4">
                <h2 id={hid} className="headline">
                  {d.label}
                </h2>
                <p className="num text-xs text-fg-soft">
                  {d.items.length} {d.items.length === 1 ? "entry" : "entries"}
                </p>
              </div>
              <ol className="mt-6">
                {groupByPlan(d.items).map((g, gi, all) => (
                  <li key={g.key}>
                    {g.items.length > 1 && (
                      <p className="mb-3 ml-[8.75rem] inline-flex rounded-full border border-border px-3 py-0.5 text-xs text-fg-soft">Hedge plan · {g.items.length} legs</p>
                    )}
                    <ul>
                      {g.items.map((it, ii) => (
                        <li key={it.id}>
                          <Entry it={it} last={gi === all.length - 1 && ii === g.items.length - 1} />
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </Tile>
          );
        })}
      </div>
    </Bento>
  );
}
