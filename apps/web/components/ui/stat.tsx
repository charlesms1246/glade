import type { ReactNode } from "react";
import { cn } from "./cn";

type Dir = "up" | "down" | "flat";

/** Direction implied by a pre-formatted delta such as "+1.2%" or "−$40". */
const dirOf = (d: string): Dir => (/^[−-]/.test(d) ? "down" : /^\+/.test(d) ? "up" : "flat");
const tint: Record<Dir, string> = { up: "bg-forest/10 text-forest", down: "bg-rose/10 text-rose", flat: "bg-sand text-ink-soft" };

/** Delta pill. Pass a formatted string; a leading hyphen is shown as a proper minus sign. */
export function Delta({ value, dir }: { value: string; dir?: Dir }) {
  const text = value.replace(/^-/, "−");
  return <span className={cn("num inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium", tint[dir ?? dirOf(text)])}>{text}</span>;
}

/** Label (mono caps), big mono value, optional delta pill and note. `size="lg"` for the one hero number on a page. */
export function Stat({ label, value, delta, note, size = "md", className }: { label: string; value: ReactNode; delta?: string | null; note?: ReactNode; size?: "md" | "lg"; className?: string }) {
  return (
    <div className={className}>
      <p className="label">{label}</p>
      <p className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={cn("num tracking-tight text-forest-deep", size === "lg" ? "text-4xl sm:text-5xl" : "text-2xl sm:text-3xl")}>{value}</span>
        {delta ? <Delta value={delta} /> : null}
      </p>
      {note ? <p className="mt-1 text-xs text-ink-soft">{note}</p> : null}
    </div>
  );
}
