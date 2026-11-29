import type { ReactNode } from "react";
import { cn } from "./cn";

type Tone = "neutral" | "accent" | "soft" | "alert" | "outline";

const tones: Record<Tone, string> = {
  neutral: "bg-raised text-fg-soft",
  accent: "bg-accent text-on-accent",
  soft: "bg-accent/15 text-accent-ink",
  alert: "border border-fg/40 text-alert",
  outline: "border border-border text-fg-soft",
};

/** Small rounded label. */
export function Pill({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

export type Mode = "shield" | "floor" | "bell" | "unattributed" | "mixed";

const modes: Record<Mode, { label: string; tone: Tone }> = {
  shield: { label: "Hedge", tone: "accent" },
  floor: { label: "Limit", tone: "soft" },
  bell: { label: "Overnight", tone: "outline" },
  unattributed: { label: "Unattributed", tone: "neutral" },
  mixed: { label: "Mixed", tone: "neutral" },
};

/** Badge for which feature owns a hedge or holding. */
export function ModeBadge({ mode, className }: { mode: Mode; className?: string }) {
  const m = modes[mode];
  return <Pill tone={m.tone} className={className}>{m.label}</Pill>;
}

/** "Paper trading · no real money" notice. Shown on every page by the shell. */
export function PaperBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-fg-soft", className)}
      title="Balances and fills are simulated at live True Markets prices. No real money moves."
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" />
      Paper trading · no real money
    </span>
  );
}
