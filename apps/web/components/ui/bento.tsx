import type { CSSProperties, ElementType, HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/**
 * Bento grid. Two ways to lay it out:
 * - flow: a 12-column grid; tiles pick a width with `col` and a height with `row`.
 * - frame: pass `cols` and `rows` as fractional tracks (e.g. cols={[1, 1, 1, 1, 1.05]}) and place each tile with
 *   `at={[col, row, colSpan, rowSpan]}` (0-based). Frames fill their parent, so a full-screen frame never scrolls;
 *   long content scrolls inside its own tile.
 */
export function Bento({ cols, rows, className, style, ...rest }: HTMLAttributes<HTMLDivElement> & { cols?: number[]; rows?: number[] }) {
  const frame: CSSProperties | undefined = cols
    ? {
        gridTemplateColumns: cols.map((f) => `minmax(0, ${f}fr)`).join(" "),
        ...(rows ? { gridTemplateRows: rows.map((f) => `minmax(0, ${f}fr)`).join(" ") } : {}),
      }
    : undefined;
  return <div className={cn("grid gap-3.5", cols ? "h-full min-h-0" : "grid-cols-12", className)} style={{ ...frame, ...style }} {...rest} />;
}

type Col = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 12;
type Row = 1 | 2 | 3;
type Tone = "default" | "feature" | "accent" | "soft" | "ink" | "sunken";

// Literal class names so Tailwind generates them.
const cols: Record<Col, string> = {
  2: "col-span-2",
  3: "col-span-3",
  4: "col-span-4",
  5: "col-span-5",
  6: "col-span-6",
  7: "col-span-7",
  8: "col-span-8",
  9: "col-span-9",
  12: "col-span-12",
};
const rows: Record<Row, string> = { 1: "row-span-1", 2: "row-span-2", 3: "row-span-3" };
const tones: Record<Tone, string> = {
  /** Flat fill, no border. */
  default: "bg-surface text-fg",
  /** Dark green with a lime glow: the hero number or the main action. */
  feature: "glow bg-feature text-on-feature",
  /** Solid lime: a single call to action. */
  accent: "bg-accent text-on-accent",
  /** Faint lime tint. */
  soft: "bg-accent/10 text-fg",
  /** Inverted: text colour as the fill, canvas colour as the ink. */
  ink: "bg-fg text-bg",
  sunken: "bg-raised text-fg",
};

/** One bento tile: a flat rounded surface. */
export function Tile({
  as,
  col,
  row,
  at,
  tone = "default",
  padded = true,
  scroll = false,
  className,
  style,
  ...rest
}: HTMLAttributes<HTMLElement> & {
  as?: ElementType;
  href?: string;
  col?: Col;
  row?: Row;
  /** Frame placement: [col, row, colSpan, rowSpan], 0-based. */
  at?: [number, number, number, number];
  tone?: Tone;
  padded?: boolean;
  /** Let long content scroll inside the tile instead of growing it. */
  scroll?: boolean;
}) {
  const Tag = as ?? "div";
  const place: CSSProperties | undefined = at ? { gridColumn: `${at[0] + 1} / span ${at[2]}`, gridRow: `${at[1] + 1} / span ${at[3]}` } : undefined;
  return (
    <Tag
      className={cn(
        "relative flex min-h-0 min-w-0 flex-col rounded-[22px] transition-colors duration-300",
        scroll ? "overflow-y-auto overscroll-contain" : "overflow-hidden",
        !at && cols[col ?? 4],
        !at && row && rows[row],
        tones[tone],
        padded && "p-6",
        className,
      )}
      style={{ ...place, ...style }}
      {...rest}
    />
  );
}

/** Small bold tile title, as in a dashboard card. */
export function TileTitle({ children, className, as: Tag = "h2" }: { children: ReactNode; className?: string; as?: ElementType }) {
  return <Tag className={cn("text-[1.05rem] font-bold leading-tight tracking-[-0.015em]", className)}>{children}</Tag>;
}

/** Tile header row: title or label on the left, optional meta on the right. */
export function TileHead({ label, meta, className }: { label: string; meta?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3", className)}>
      <p className="label">{label}</p>
      {meta ? <div className="num text-xs text-fg-soft">{meta}</div> : null}
    </div>
  );
}
