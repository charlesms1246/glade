/**
 * A soft, wave-shaped fade at the bottom of a section into the colour of the next one: three layered sine waves in
 * that colour at rising opacity, slightly blurred so they melt together.
 */
export function WaveFade({ to = "var(--bg)", className }: { to?: string; className?: string }) {
  const layers = [
    { d: "M0 70 C240 30 480 110 720 70 C960 30 1200 110 1440 70 V200 H0Z", o: 0.3 },
    { d: "M0 105 C240 145 480 65 720 105 C960 145 1200 65 1440 105 V200 H0Z", o: 0.55 },
    { d: "M0 140 C240 115 480 170 720 140 C960 110 1200 168 1440 140 V200 H0Z", o: 1 },
  ];
  return (
    <svg aria-hidden viewBox="0 0 1440 200" preserveAspectRatio="none" className={`pointer-events-none absolute inset-x-0 bottom-0 h-48 w-full ${className ?? ""}`} style={{ filter: "blur(6px)" }}>
      {layers.map((l) => (
        <path key={l.o} d={l.d} fill={to} opacity={l.o} />
      ))}
      <rect y="185" width="1440" height="15" fill={to} />
    </svg>
  );
}
