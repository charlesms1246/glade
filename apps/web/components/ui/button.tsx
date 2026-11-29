import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent font-semibold hover:bg-accent/85 shadow-[0_0_0_1px_color-mix(in_oklab,var(--accent)_60%,transparent)]",
  secondary: "bg-raised text-fg hover:bg-line",
  ghost: "text-fg-soft hover:bg-raised hover:text-fg",
};
const sizes: Record<Size, string> = {
  sm: "h-9 px-4 text-xs",
  md: "h-11 px-6 text-sm",
  lg: "h-14 px-8 text-base",
};

/** Class string for button styling, for use on custom elements. */
export const buttonClass = (variant: Variant = "primary", size: Size = "md", extra?: string) =>
  cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-colors duration-150 disabled:pointer-events-none disabled:bg-raised disabled:text-fg-soft disabled:shadow-none",
    variants[variant],
    sizes[size],
    extra,
  );

type Common = { variant?: Variant; size?: Size; loading?: boolean; children: ReactNode; className?: string };

/**
 * Pill button. Pass `href` to render a link, otherwise a button.
 * `loading` disables it and shows a spinner (the label stays so width does not jump).
 */
export function Button(props: Common & ({ href: string } | ({ href?: undefined } & ButtonHTMLAttributes<HTMLButtonElement>))) {
  const { variant, size, loading, children, className, ...rest } = props;
  const cls = buttonClass(variant, size, className);
  if ("href" in rest && rest.href !== undefined) {
    return (
      <Link href={rest.href} className={cls}>
        {children}
      </Link>
    );
  }
  const { disabled, type = "button", ...btn } = rest as ButtonHTMLAttributes<HTMLButtonElement>;
  return (
    <button type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...btn}>
      {loading && <span aria-hidden className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />}
      {children}
    </button>
  );
}
