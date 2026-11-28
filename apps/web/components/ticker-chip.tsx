import { cn } from "@/components/ui/cn";

/** Round monogram for a stock ticker, used in lists. Decorative: the symbol is always printed next to it. */
export function TickerChip({ symbol, className }: { symbol: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("num inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sand text-xs font-medium text-forest-deep", className)}
    >
      {symbol.slice(0, 4)}
    </span>
  );
}
