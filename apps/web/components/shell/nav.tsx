"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";

const icon = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {d}
  </svg>
);

export const NAV = [
  { href: "/home", label: "Home", tab: true, icon: icon(<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" />) },
  { href: "/buy", label: "Buy", tab: false, icon: icon(<path d="M12 5v14M5 12h14" />) },
  { href: "/shield", label: "Shield", tab: true, icon: icon(<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />) },
  { href: "/floor", label: "Floor", tab: true, icon: icon(<path d="M3 17h18M5 13l4-4 3 3 6-6" />) },
  { href: "/bell", label: "Bell", tab: true, icon: icon(<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15zM10 21h4" />) },
  { href: "/activity", label: "Activity", tab: true, icon: icon(<path d="M4 6h16M4 12h16M4 18h10" />) },
] as const;

const active = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/** Left sidebar links (desktop). */
export function SidebarLinks() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="mt-8 flex flex-col gap-1">
      {NAV.map((n) => (
        <Link
          key={n.href}
          href={n.href}
          aria-current={active(path, n.href) ? "page" : undefined}
          className={cn("flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors duration-150", active(path, n.href) ? "bg-forest text-paper" : "text-ink-soft hover:bg-sand hover:text-forest")}
        >
          {n.icon}
          {n.label}
        </Link>
      ))}
    </nav>
  );
}

/** Bottom tab bar (mobile): Home, Shield, Floor, Bell, Activity. */
export function TabBar() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto flex max-w-md justify-between px-2">
        {NAV.filter((n) => n.tab).map((n) => (
          <li key={n.href} className="flex-1">
            <Link href={n.href} aria-current={active(path, n.href) ? "page" : undefined} className={cn("flex flex-col items-center gap-0.5 py-2 text-[11px]", active(path, n.href) ? "text-forest" : "text-ink-soft")}>
              {n.icon}
              {n.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Sign-out button; styled as a sidebar row. */
export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      className={className}
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.push("/");
        router.refresh();
      }}
    >
      Sign out
    </button>
  );
}
