const R = 80;
const CX = 100;
const CY = 100;
const MAX = 1.5;
const ARC = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`;

const clamp = (v: number) => Math.min(Math.max(Number.isFinite(v) ? v : 0, 0), MAX);

/** Point on the arc at a fraction of the full 0..1.5 scale, pushed out by `d`. */
const at = (v: number, d = 0) => {
  const a = Math.PI * (1 - clamp(v) / MAX);
  return { x: CX + (R + d) * Math.cos(a), y: CY - (R + d) * Math.sin(a) };
};

/** Arc path between two fractions of the scale (always under half a turn, drawn clockwise). */
const arcBetween = (from: number, to: number) => {
  const a = at(from);
  const b = at(to);
  return `M ${a.x} ${a.y} A ${R} ${R} 0 0 1 ${b.x} ${b.y}`;
};

/**
 * Semicircle gauge of how much of the stock value is hedged.
 * `value` is a fraction 0..1.5 (1 = fully hedged). The part past 1 is over-hedged and is drawn as a hatched, outlined
 * segment with a warning mark, so it reads without color. `target` adds a tick (e.g. a Shield ratio).
 * `before` (optional) splits the fill: solid up to what is already hedged, softer for what this plan adds.
 * Server-renderable.
 */
export function ProtectionGauge({
  value,
  target,
  before,
  caption = "hedged",
  className,
}: {
  value: number;
  target?: number;
  before?: number;
  caption?: string;
  className?: string;
}) {
  const v = clamp(value);
  const over = v > 1.0001;
  const shown = Math.round(v * 100);
  const b = before === undefined ? null : Math.min(clamp(before), Math.min(v, 1));
  const hundred = at(1, 9);
  const hundredIn = at(1, -9);
  const tick = target === undefined ? null : { a: at(target, -11), b: at(target, 11) };
  const label = `${shown}% of your stock value is ${caption}${over ? ", which is over-hedged" : ""}${
    b === null ? "" : `; ${Math.round(b * 100)}% already hedged`
  }${target === undefined ? "" : `; target ${Math.round(target * 100)}%`}`;
  const solid = b === null ? Math.min(v, 1) : b;
  return (
    <svg viewBox="0 0 200 120" className={className ?? "h-auto w-full max-w-[18rem]"} role="img" aria-label={label}>
      <path d={ARC} pathLength={150} fill="none" stroke="var(--raised)" strokeWidth="14" strokeLinecap="round" />
      {b !== null && v > b && (
        <path d={ARC} pathLength={150} fill="none" stroke="var(--chart-3)" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${Math.min(v, 1) * 100} 200`} className="transition-[stroke-dasharray] duration-500" />
      )}
      {solid > 0 && (
        <path d={ARC} pathLength={150} fill="none" stroke="var(--accent-ink)" strokeWidth="14" strokeLinecap="round" strokeDasharray={`${solid * 100} 200`} className="transition-[stroke-dasharray] duration-500" />
      )}
      {over && (
        <g>
          {/* Over-hedged: outlined band with short hatch dashes, no fill color. */}
          <path d={arcBetween(1, v)} fill="none" stroke="var(--fg)" strokeWidth="14" />
          <path d={arcBetween(1, v)} fill="none" stroke="var(--surface)" strokeWidth="10" />
          <path d={arcBetween(1, v)} fill="none" stroke="var(--fg)" strokeWidth="10" strokeDasharray="1.5 2.5" />
        </g>
      )}
      <line x1={hundred.x} y1={hundred.y} x2={hundredIn.x} y2={hundredIn.y} stroke="var(--fg-soft)" strokeWidth="1" strokeDasharray="2 2" />
      {tick && <line x1={tick.a.x} y1={tick.a.y} x2={tick.b.x} y2={tick.b.y} stroke="var(--fg)" strokeWidth="2.5" strokeLinecap="round" />}
      <text x={CX} y={CY - 14} textAnchor="middle" className="num" fontSize="30" fontWeight="600" fill="var(--fg)">
        {shown}%
      </text>
      {over ? (
        <g>
          <path d={`M ${CX - 33} ${CY + 7} l 4.5 -8 l 4.5 8 z`} fill="none" stroke="var(--fg)" strokeWidth="1.2" strokeLinejoin="round" />
          <text x={CX + 5} y={CY + 6} textAnchor="middle" fontSize="10" fontWeight="600" fill="var(--fg)">
            over-hedged
          </text>
        </g>
      ) : (
        <text x={CX} y={CY + 6} textAnchor="middle" fontSize="10" fill="var(--fg-soft)">
          {caption}
        </text>
      )}
    </svg>
  );
}
