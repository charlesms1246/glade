import { cn } from "./cn";

/** Pulsing placeholder block. Size it with className (e.g. "h-40 w-full"). */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-xl bg-raised", className)} />;
}
