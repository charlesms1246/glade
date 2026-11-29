import type { ElementType, HTMLAttributes } from "react";
import { cn } from "./cn";

type Tone = "default" | "sunken" | "feature";

const tones: Record<Tone, string> = {
  default: "bg-surface text-fg",
  sunken: "bg-raised text-fg",
  /** The one feature surface per page. */
  feature: "glow bg-feature text-on-feature",
};

/**
 * Surface container: flat surface, no border, 22px corners.
 * `tone="feature"` is the single glowing surface a page may use; `sunken` is a quiet raised fill.
 */
export function Card({
  as,
  tone = "default",
  padded = true,
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: ElementType; tone?: Tone; padded?: boolean }) {
  const Tag = as ?? "div";
  return <Tag className={cn("rounded-[22px]", tones[tone], padded && "p-6", className)} {...rest} />;
}
