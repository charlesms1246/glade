"use client";

import { useState, type ReactNode } from "react";
import { AreaChart } from "@/components/charts/area-chart";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { SeriesPoint } from "@/lib/client/equity-path";
import { signedPct } from "@/lib/client/format";
import { usePoll } from "@/lib/client/use-poll";

const RANGES = [
  { days: 1, label: "1D" },
  { days: 7, label: "1W" },
  { days: 30, label: "1M" },
] as const;

/**
 * Paper equity over time with pill range tabs, and the Floor target as a dashed line when a mandate is active.
 * `head` renders left of the tabs and receives the change over the selected range (e.g. "+1.20% 1W"), or null while loading.
 */
export function EquityChart({
  initialDays = 7,
  head,
  liveEquityUsd,
}: {
  initialDays?: 1 | 7 | 30;
  head?: (delta: string | null) => ReactNode;
  /** Equity right now. Snapshots are taken every 15 minutes, so this is appended as the last point. */
  liveEquityUsd?: string;
}) {
  const [days, setDays] = useState<number>(initialDays);
  const { data } = usePoll<{ points: SeriesPoint[] }>(`/api/equity?days=${days}`, 120_000, false);
  const stored = data?.points ?? [];
  const last = stored.at(-1);
  const pts: SeriesPoint[] =
    liveEquityUsd && last ? [...stored, { ...last, at: new Date().toISOString(), equityUsd: liveEquityUsd }] : stored;
  const a = Number(pts[0]?.equityUsd ?? 0);
  const b = Number(pts.at(-1)?.equityUsd ?? 0);
  const range = RANGES.find((r) => r.days === days)?.label ?? "";
  const delta = pts.length >= 2 && a > 0 ? `${signedPct(b / a - 1)} ${range}` : null;
  return (
    <div>
      <div className="flex items-start justify-between gap-6">
        <div className="min-w-0">{head?.(delta)}</div>
        <div role="group" aria-label="Chart range" className="flex shrink-0 gap-1 rounded-full border border-border bg-bg/40 p-1">
          {RANGES.map((r) => (
            <button
              key={r.days}
              type="button"
              aria-pressed={days === r.days}
              onClick={() => setDays(r.days)}
              className={cn(
                "num h-8 min-w-12 rounded-full px-3.5 text-xs font-medium transition-colors duration-150",
                days === r.days ? "bg-accent text-on-accent" : "text-fg-soft hover:bg-raised hover:text-fg",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-8">
        {!data ? (
          <Skeleton className="h-64 w-full rounded-2xl" />
        ) : pts.length < 2 ? (
          <EmptyState title="Your equity line is filling in" />
        ) : (
          <AreaChart points={pts} height={260} />
        )}
      </div>
    </div>
  );
}
