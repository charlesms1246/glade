"use client";

import { useState } from "react";
import { AreaChart } from "@/components/charts/area-chart";
import { cn } from "@/components/ui/cn";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { SeriesPoint } from "@/lib/client/equity-path";
import { usePoll } from "@/lib/client/use-poll";

const RANGES = [
  { days: 1, label: "1D" },
  { days: 7, label: "1W" },
  { days: 30, label: "1M" },
] as const;

/** Paper equity over time with range tabs, and the Floor target as a dashed line when a mandate is active. */
export function EquityChart({ initialDays = 7 }: { initialDays?: 1 | 7 | 30 }) {
  const [days, setDays] = useState<number>(initialDays);
  const { data } = usePoll<{ points: SeriesPoint[] }>(`/api/equity?days=${days}`, 120_000, false);
  return (
    <div>
      <div role="group" aria-label="Chart range" className="flex gap-1">
        {RANGES.map((r) => (
          <button
            key={r.days}
            type="button"
            aria-pressed={days === r.days}
            onClick={() => setDays(r.days)}
            className={cn(
              "num h-8 rounded-full px-3 text-xs font-medium transition-colors duration-150",
              days === r.days ? "bg-forest text-paper" : "text-ink-soft hover:bg-sand hover:text-forest",
            )}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {!data ? (
          <Skeleton className="h-56 w-full rounded-xl" />
        ) : data.points.length < 2 ? (
          <EmptyState title="Your equity line is filling in">
            Glade records your paper equity every 15 minutes. Check back shortly.
          </EmptyState>
        ) : (
          <AreaChart points={data.points} height={240} />
        )}
      </div>
    </div>
  );
}
