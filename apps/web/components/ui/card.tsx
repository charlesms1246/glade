import type { ElementType, HTMLAttributes } from "react";
import { cn } from "./cn";

type Tone = "default" | "sunken" | "feature";

const tones: Record<Tone, string> = {
  default: "border border-border bg-surface text-ink",
  sunken: "bg-sand text-ink",
  /** The one forest-deep surface per page. */
  feature: "bg-forest-deep text-paper",
};

/**
 * Surface container: white, 1px border, rounded-2xl.
 * `tone="feature"` is the single dark surface a page may use; `sunken` is a quiet sand fill.
 */
export function Card({
  as,
  tone = "default",
  padded = true,
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { as?: ElementType; tone?: Tone; padded?: boolean }) {
  const Tag = as ?? "div";
  return <Tag className={cn("rounded-2xl", tones[tone], padded && "p-5 sm:p-6", className)} {...rest} />;
}
