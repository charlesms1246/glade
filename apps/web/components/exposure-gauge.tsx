import { ProtectionGauge } from "@/components/charts/protection-gauge";
import { pct } from "@/lib/client/format";

const parts = [
  { key: "shielded", label: "Hedged", swatch: "bg-accent" },
  { key: "floored", label: "Under Limit", swatch: "bg-accent/50" },
  { key: "exposed", label: "Exposed", swatch: "border border-dashed border-fg-soft" },
] as const;

/** Share of stock value hedged by Shield/Bell, by Floor, and left exposed. */
export function ExposureGauge({ exposure }: { exposure: Record<(typeof parts)[number]["key"], string> }) {
  const hedged = Number(exposure.shielded) + Number(exposure.floored);
  const over = hedged > 1.0001;
  return (
    <div>
      <div className="flex justify-center">
        <ProtectionGauge value={hedged} className="h-auto w-full max-w-[15rem]" />
      </div>
      <dl className="mt-5 space-y-2.5 text-sm">
        {parts.map((p) => (
          <div key={p.key} className="flex items-center gap-3">
            <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${p.swatch}`} />
            <dt className="text-fg-soft">{p.label}</dt>
            <dd className="num ml-auto font-medium">{pct(exposure[p.key])}</dd>
          </div>
        ))}
      </dl>
      {over && (
        <p className="mt-4 flex gap-2 rounded-xl border border-dashed border-fg/40 px-3 py-2.5 text-xs leading-relaxed text-alert">
          <svg aria-hidden viewBox="0 0 16 16" width="14" height="14" className="mt-px shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M8 1.8 14.6 13.6H1.4Z" strokeLinejoin="round" />
            <path d="M8 6.2v3.4M8 11.6v.1" />
          </svg>
          <span>Over-hedged: shorts are {pct(hedged)} of stock value.</span>
        </p>
      )}
    </div>
  );
}
