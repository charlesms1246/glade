"use client";

import { AreaChart } from "@/components/charts/area-chart";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import type { SeriesPoint } from "@/lib/client/equity-path";
import { usePoll } from "@/lib/client/use-poll";

/**
 * Paper equity with the Floor target line. With an active mandate the recorded target is drawn as is.
 * With `preview`, the target is projected from the chosen percentage (rising with new highs when ratchet is on).
 */
export function FloorPreview({ preview, floorPct, ratchet }: { preview?: boolean; floorPct: number; ratchet: boolean }) {
  const { data } = usePoll<{ points: SeriesPoint[] }>("/api/equity?days=7", 120_000, false);
  if (!data) return <Skeleton className="h-56 w-full" />;
  if (data.points.length < 2) {
    return <EmptyState title="Equity line coming soon">Your equity line fills in as Glade records it every 15 minutes. Check back shortly.</EmptyState>;
  }
  let points = data.points;
  if (preview) {
    const f = floorPct / 100;
    const start = Number(points[0]!.equityUsd);
    let high = start;
    points = points.map((p) => {
      high = ratchet ? Math.max(high, Number(p.equityUsd)) : start;
      return { ...p, floorUsd: (high * f).toFixed(2) };
    });
  }
  return <AreaChart points={points} height={220} />;
}
