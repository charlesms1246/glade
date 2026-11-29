"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Picks the signed-in chrome by route: the landing page keeps its public bar; every other page gets the sidebar. */
export function SignedInChrome({ landing, app }: { landing: ReactNode; app: ReactNode }) {
  return usePathname() === "/" ? landing : app;
}
