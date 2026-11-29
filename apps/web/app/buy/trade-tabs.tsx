"use client";

import { useState } from "react";
import { cn } from "@/components/ui/cn";
import { BuyFlow } from "./buy-flow";
import { SellFlow } from "./sell-flow";

/** Buy or sell, as two tabs over one page. */
export function TradeTabs() {
  const [tab, setTab] = useState<"buy" | "sell">("buy");
  return (
    <div>
      <div role="tablist" aria-label="Buy or sell" className="mb-4 inline-flex rounded-full bg-surface p-1">
        {(["buy", "sell"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn("rounded-full px-5 py-1.5 text-sm font-medium capitalize transition-colors", tab === t ? "bg-raised text-fg" : "text-fg-soft hover:text-fg")}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "buy" ? <BuyFlow /> : <SellFlow />}
    </div>
  );
}
