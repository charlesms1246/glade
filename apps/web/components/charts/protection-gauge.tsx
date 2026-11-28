const R = 80;
const CX = 100;
const CY = 100;
const MAX = 1.5;
const ARC = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;

/** Point on the arc at a fraction of the full 0..1.5 scale, pushed out by `d`. */
const at = (v: number, d = 0) => {
  const a = Math.PI * (1 - Math.min(Math.max(v, 0), MAX) / MAX);
  return { x: CX + (R + d) * Math.cos(a), y: CY - (R + d) * Math.sin(a) };
};

/**
 * Semicircle gauge of how much of the stock value is hedged.
 * `value` is a fraction 0..1.5 (1 = fully hedged); the part past 1 is drawn in rose as over-hedged.
 * `target` adds a tick (e.g. a Shield ratio). Server-renderable.
 */
export function ProtectionGauge({ value, target, caption = "hedged", className }: { value: number; target?: number; caption?: string; className?: string }) {
  const v = Math.min(Math.max(Number.isFinite(value) ? value : 0, 0), MAX);
  const over = v > 1.0001;
  const shown = Math.round(v * 100);
  const hundred = at(1);
  const hundredIn = at(1, -10);
  const tick = target === undefined ? null : { a: at(target, -9), b: at(target, 9) };
  const label = `${shown}% of your stock value is ${caption}${over ? ", which is over-hedged" : ""}${target === undefined ? "" : `; target ${Math.round(target * 100)}%`}`;
  return (
    <svg viewBox="0 0 200 120" className={className ?? "h-auto w-full max-w-[18rem]"} role="img" aria-label={label}>
      <path d={ARC} pathLength={150} fill="none" stroke="var(--sand)" strokeWidth="14" strokeLinecap="round" />
      {v > 0 && (
        <path d={ARC} pathLength={150} fill="none" stroke="var(--forest)" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${Math.min(v, 1) * 100} 200`} className="transition-[stroke-dasharray] duration-500" />
      )}
      {over && <path d={ARC} pathLength={150} fill="none" stroke="var(--rose)" strokeWidth="14" strokeDasharray={`0 100 ${(v - 1) * 100} 200`} />}
      <line x1={hundred.x} y1={hundred.y} x2={hundredIn.x} y2={hundredIn.y} stroke="var(--ink-soft)" strokeWidth="1" opacity="0.5" />
      {tick && <line x1={tick.a.x} y1={tick.a.y} x2={tick.b.x} y2={tick.b.y} stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />}
      <text x={CX} y={CY - 14} textAnchor="middle" className="num" fontSize="30" fill={over ? "var(--rose)" : "var(--forest-deep)"}>
        {shown}%
      </text>
      <text x={CX} y={CY + 6} textAnchor="middle" fontSize="9" fill="var(--ink-soft)" letterSpacing="1.5">
        {over ? "OVER-HEDGED" : caption.toUpperCase()}
      </text>
    </svg>
  );
}
