import { cn } from "@/components/ui/cn";

/** Round monogram for a stock ticker, used in lists. Decorative: the symbol is always printed next to it. */
export function TickerChip({ symbol, className }: { symbol: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "num inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-raised text-[11px] font-semibold tracking-tight text-fg",
        className,
      )}
    >
      {symbol.slice(0, 4)}
    </span>
  );
}
