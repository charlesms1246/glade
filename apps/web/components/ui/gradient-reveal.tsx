"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "./cn";

/**
 * Gradient reveal: a soft hill rises out of a section as you scroll and swells until its core fills the screen,
 * handing you straight into the next section (whose background is the core colour).
 *
 * How it is drawn (plain 2D canvas, redrawn on scroll):
 * - The hill is a bell curve rising from nothing at the edge, y = H · exp(−|x − cx|^q / w^q). As progress p goes 0 → 1 it grows taller (H) and
 *   wider (w), and its exponent q rises from 2 towards 5, so the round peak flattens into a broad arch.
 * - There are N bands, and every band is the same curve drawn a little lower (height × s_k, same width). The bands
 *   therefore come out thick near the peak and squeezed together at the feet, which reads as a landscape rather
 *   than a stack of rings.
 * - Band colours run on a ramp from `from` (the departing section, so the outer band dissolves into it) through a
 *   lime-lit green to `to` (the next section).
 * - The whole canvas sits under one CSS blur that grows with p, so the bands melt together. The canvas is
 *   oversized so the blur never pulls in a transparent edge.
 * - H is solved per screen size so the core band reaches both top corners exactly as p reaches 1.
 * - The peak leans a little toward the cursor and lets go as it fills the screen.
 *
 * `mode="scroll"`: wraps a section. The section stays pinned while the hill rises over it across `travel` of scroll.
 *   The hill completes at `handoff` × travel. Give the following section a lower z-index and a negative top margin
 *   of 100svh + (1 − handoff) × travel, so it is already pinned underneath at that moment; the stage then hides
 *   itself and the next section takes over with no blank screen in between.
 * `mode="intro"`: fills its positioned parent and swells once on mount up to `peak`.
 */
export function GradientReveal({
  mode = "scroll",
  from = "var(--bg)",
  to = "var(--feature)",
  bands = 10,
  peak = 0.35,
  travel = "90vh",
  handoff = 0.8,
  direction = "up",
  lean = 0.12,
  className,
  children,
  next,
}: {
  mode?: "scroll" | "intro";
  from?: string;
  to?: string;
  bands?: number;
  peak?: number;
  travel?: string;
  /** Fraction of `travel` at which the hill fills the screen and the next section takes over. */
  handoff?: number;
  /** "up": the hill rises from the bottom edge. "down": it hangs from the top edge and grows downward. */
  direction?: "up" | "down";
  lean?: number;
  className?: string;
  children?: ReactNode;
  /** A decorative copy of the next section, faded in over the hill as it fills, so the screen is never empty. */
  next?: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = root.current;
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!host || !cv || !ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Resolve the CSS colour ramp to concrete colours the canvas understands.
    let colours: string[] = [];
    let core = "";
    const probe = document.createElement("span");
    probe.style.display = "none";
    host.appendChild(probe);
    const resolve = (css: string) => {
      probe.style.color = "";
      probe.style.color = css;
      return getComputedStyle(probe).color;
    };
    const mid = "var(--hill-mid)";
    const readColours = () => {
      colours = Array.from({ length: bands }, (_, k) => {
        const t = k / (bands - 1); // 0 = outer band, 1 = core
        return t < 0.35
          ? resolve(`color-mix(in oklab, ${mid} ${Math.round((t / 0.35) * 100)}%, ${from})`)
          : resolve(`color-mix(in oklab, ${to} ${Math.round(((t - 0.35) / 0.65) * 100)}%, ${mid})`);
      });
      core = resolve(to);
    };
    readColours();

    const PAD = 120; // oversize so the blur has real colour to sample at the edges
    let W = 0;
    let Hv = 0;
    let p = 0;
    let lean01 = 0; // −1..1, cursor position across the screen
    let raf = 0;

    const size = () => {
      const r = cv.parentElement!.getBoundingClientRect();
      W = r.width;
      Hv = r.height;
      cv.width = Math.round(W + PAD * 2);
      cv.height = Math.round(Hv + PAD * 2);
    };

    const draw = () => {
      raf = 0;
      ctx.clearRect(0, 0, cv.width, cv.height);
      // Hand-off: once the core fills the screen, step aside so the next section (same colour, underneath) shows.
      if (mode === "scroll") {
        host.style.visibility = p >= 0.995 ? "hidden" : "visible";
        host.style.setProperty("--next", Math.min(Math.max((p - 0.62) / 0.3, 0), 1).toFixed(3));
      }
      if (p <= 0.001 || (reduce && p < 0.995)) {
        cv.style.filter = "none";
        return;
      }
      if (p >= 0.995) {
        ctx.fillStyle = core;
        ctx.fillRect(0, 0, cv.width, cv.height);
        cv.style.filter = "none";
        return;
      }
      const e = p * p * (3 - 2 * p); // smoothstep
      const q = 2 + 3 * e; // shoulders flatten as it swells
      const w = W * (0.2 + 0.42 * e);
      const sCore = 0.45;
      // Height at which the core band reaches the top corners at p = 1.
      const gEdge = Math.exp(-Math.pow(W / 2 / (W * 0.62), 5));
      const Hfull = (Hv * 1.08) / (sCore * gEdge);
      const H0 = 0; // the hill rises from nothing at the edge
      const Hp = H0 + (Hfull - H0) * Math.pow(e, 2);
      const cx = PAD + W / 2 + lean01 * (W / 2) * lean * (1 - e);
      const base = PAD + Hv;
      const step = Math.max(4, Math.round(W / 140));
      // "down" mirrors the drawing vertically, so the same hill grows from the top edge.
      if (direction === "down") ctx.setTransform(1, 0, 0, -1, 0, cv.height);
      for (let k = 0; k < bands; k++) {
        const s = 1 - (k / (bands - 1)) * (1 - sCore);
        ctx.beginPath();
        ctx.moveTo(0, cv.height);
        for (let x = 0; x <= cv.width; x += step) {
          const g = Math.exp(-Math.pow(Math.abs(x - cx) / w, q));
          ctx.lineTo(x, base - Hp * s * g);
        }
        ctx.lineTo(cv.width, cv.height);
        ctx.closePath();
        ctx.fillStyle = colours[k]!;
        ctx.fill();
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      cv.style.filter = `blur(${Math.round(18 + 46 * e)}px)`;
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(draw);
    };

    const onScroll = () => {
      const r = host.getBoundingClientRect();
      const travelPx = r.height - window.innerHeight;
      p = travelPx > 0 ? Math.min(Math.max(-r.top / (travelPx * handoff), 0), 1) : 0;
      schedule();
    };
    const onMove = (ev: PointerEvent) => {
      lean01 = (ev.clientX / window.innerWidth) * 2 - 1;
      schedule();
    };
    const onResize = () => {
      size();
      if (mode === "scroll") onScroll();
      else schedule();
    };
    const mo = new MutationObserver(() => {
      readColours();
      schedule();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    size();
    let introRaf = 0;
    if (mode === "intro") {
      if (reduce) {
        p = peak;
        schedule();
      } else {
        const t0 = performance.now();
        const tick = (t: number) => {
          const k = Math.min((t - t0) / 1600, 1);
          p = peak * (1 - Math.pow(1 - k, 3));
          draw();
          if (k < 1) introRaf = requestAnimationFrame(tick);
        };
        introRaf = requestAnimationFrame(tick);
      }
    } else {
      // With reduced motion the hill is never drawn; the scroll position still drives the hand-off (a plain cut).
      onScroll();
      window.addEventListener("scroll", onScroll, { passive: true });
      if (!reduce) window.addEventListener("pointermove", onMove, { passive: true });
    }
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(introRaf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("resize", onResize);
      mo.disconnect();
      probe.remove();
    };
  }, [mode, from, to, bands, peak, lean, handoff, direction]);

  const layer = <canvas ref={canvas} aria-hidden className="pointer-events-none absolute -inset-[120px] z-20 h-[calc(100%+240px)] w-[calc(100%+240px)]" />;

  if (mode === "intro") {
    return (
      <div ref={root} aria-hidden className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
        {layer}
      </div>
    );
  }

  return (
    // `isolate` keeps the canvas inside this stage. The caller stacks stages above the sections that follow them
    // (z-index), and the stage hides itself once the core fills the screen.
    <div ref={root} className={cn("relative isolate", className)} style={{ height: `calc(100svh + ${travel})` }}>
      <div className="sticky top-0 h-svh overflow-hidden">
        {children}
        {layer}
        {next ? (
          <div inert aria-hidden className="pointer-events-none absolute inset-0 z-30" style={{ opacity: "var(--next, 0)" }}>
            {next}
          </div>
        ) : null}
      </div>
    </div>
  );
}
