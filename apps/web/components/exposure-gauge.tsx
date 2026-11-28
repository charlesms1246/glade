import { ProtectionGauge } from "@/components/charts/protection-gauge";
import { pct } from "@/lib/client/format";

const parts = [
  { key: "shielded", label: "Shielded", className: "bg-forest" },
  { key: "floored", label: "Floored", className: "bg-moss" },
  { key: "exposed", label: "Exposed", className: "bg-sand-deep" },
] as const;

/** Share of stock value hedged by Shield/Bell, by Floor, and left exposed. */
export function ExposureGauge({ exposure }: { exposure: Record<(typeof parts)[number]["key"], string> }) {
  const hedged = Number(exposure.shielded) + Number(exposure.floored);
  const over = hedged > 1.0001;
  return (
    <div>
      <div className="flex justify-center">
        <ProtectionGauge value={hedged} />
      </div>
      <dl className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-1 text-sm">
        {parts.map((p) => (
          <div key={p.key} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${p.className}`} />
            <dt className="text-ink-soft">{p.label}</dt>
            <dd className="num font-medium">{pct(exposure[p.key])}</dd>
          </div>
        ))}
      </dl>
      {over && <p className="mt-2 text-xs text-rose">Over-hedged: your shorts add up to {pct(hedged)} of your stock value, so a rise in the stocks would lose money on the hedge.</p>}
    </div>
  );
}
