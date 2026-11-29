"use client";

import { useEffect, useState } from "react";
import { cn } from "@/components/ui/cn";

const SECTIONS = [
  { id: "top", label: "Overview" },
  { id: "hedge", label: "Hedge" },
  { id: "limit", label: "Limit" },
  { id: "overnight", label: "Overnight" },
  { id: "proof", label: "Results" },
];

/** Quick-scroll list fixed at the bottom right of the landing page; the section in view is highlighted. */
export function SectionNav() {
  const [active, setActive] = useState("top");
  useEffect(() => {
    const onScroll = () => {
      // The active section is the last one whose top has passed a third of the way down the screen.
      const line = window.innerHeight / 3;
      let cur = "top";
      for (const s of SECTIONS.slice(1)) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= line) cur = s.id;
      }
      setActive(cur);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const go = (id: string) => {
    if (id === "top") return window.scrollTo({ top: 0, behavior: "smooth" });
    const el = document.getElementById(id);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY, behavior: "smooth" });
  };
  return (
    <nav aria-label="Sections" className="glass fixed bottom-6 right-6 z-50 flex flex-col gap-0.5 rounded-2xl p-1.5 text-[13px]">
      {SECTIONS.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => go(s.id)}
          aria-current={active === s.id ? "true" : undefined}
          className={cn(
            "flex items-center gap-2.5 rounded-xl px-3 py-1.5 text-left transition-colors",
            active === s.id ? "bg-fg/10 font-medium text-fg" : "text-fg-soft hover:text-fg",
          )}
        >
          <span aria-hidden className={cn("h-1.5 w-1.5 rounded-full", active === s.id ? "bg-accent" : "bg-fg/25")} />
          {s.label}
        </button>
      ))}
    </nav>
  );
}
