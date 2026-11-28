import type { ReactNode } from "react";
import { cn } from "./cn";

/** Mono caps section label, optionally numbered: `<SectionLabel n={1}>Shield</SectionLabel>` renders "01 · SHIELD". */
export function SectionLabel({ n, children, className }: { n?: number; children: ReactNode; className?: string }) {
  return (
    <p className={cn("label", className)}>
      {n !== undefined && <span className="text-forest">{String(n).padStart(2, "0")} · </span>}
      {children}
    </p>
  );
}
