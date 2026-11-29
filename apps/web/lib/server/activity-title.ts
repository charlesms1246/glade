const DECISION_TITLE: Record<string, string> = {
  bell_report: "Overnight report",
  bell_report_unavailable: "Overnight report unavailable",
  bell_snapshot: "Overnight estimate saved",
  bell_unwind_stuck: "Overnight hedge still closing",
  floor_wind_down: "Limit hedge closed",
};

/** Plain-English title for an engine decision; unknown actions fall back to their words. */
export const decisionTitle = (action: string) => {
  const words = action.replaceAll("_", " ").replace(/^floor\b/, "limit").replace(/^bell\b/, "overnight");
  return DECISION_TITLE[action] ?? words.charAt(0).toUpperCase() + words.slice(1);
};

const usd = (v: string) => `$${Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Plain-English title for an order. `qty` is a decimal string in `qtyUnit` (USD for "quote"). */
export function orderTitle(kind: string, qty: string, qtyUnit: string, symbol: string): string {
  const amount = qtyUnit === "quote" ? `${usd(qty)} of ${symbol}` : `${qty} ${symbol}`;
  switch (kind) {
    case "spot_buy":
      return `Buy ${amount}`;
    case "spot_sell":
      return `Sell ${amount}`;
    case "open":
      return `Hedge ${qty} ${symbol}`;
    case "increase":
      return `Raise the ${symbol} hedge by ${qty}`;
    case "decrease":
      return `Trim the ${symbol} hedge by ${qty}`;
    case "close":
      return `Remove the ${symbol} hedge (${qty})`;
    default:
      return `${kind.replaceAll("_", " ")}: ${amount}`;
  }
}
