import Link from "next/link";
import { connection } from "next/server";
import { PaperBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { sessionUserId } from "@/lib/server/session";
import { SidebarLinks, SignOutButton, TabBar } from "./nav";

const publicLinks = [
  { href: "/bell", label: "Bell" },
  { href: "/replay", label: "Floor replay" },
  { href: "/verify", label: "Verify" },
];

const Logo = () => (
  <Link href="/" className="font-display text-2xl tracking-tight text-forest">
    Glade
  </Link>
);

/** Slim top bar for public pages (also the Suspense fallback while the session is read). */
export function PublicBar({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <header className={signedIn ? "border-b border-border lg:hidden" : "border-b border-border"}>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-4">
        <div className="flex items-center gap-4">
          <Logo />
          <span className="hidden sm:block">
            <PaperBadge />
          </span>
        </div>
        <nav aria-label="Public" className="flex items-center gap-x-5 text-sm text-ink-soft sm:gap-x-6">
          {!signedIn &&
            publicLinks.map((n) => (
              <Link key={n.href} href={n.href} className={n.href === "/bell" ? "hover:text-forest" : "hidden hover:text-forest sm:inline"}>
                {n.label}
              </Link>
            ))}
          {!signedIn && (
            <Link href="/login" className={buttonClass("primary", "sm")}>
              Sign in
            </Link>
          )}
        </nav>
      </div>
      <div className="px-6 pb-3 sm:hidden">
        <PaperBadge />
      </div>
    </header>
  );
}

/**
 * Signed out: the public top bar. Signed in: a left sidebar on lg+ and a bottom tab bar below it, plus a slim
 * mobile top bar. The `data-app-shell` marker lets the stylesheet make room for the sidebar.
 */
export async function Chrome() {
  // Session checks compare against the clock, so this renders per request.
  await connection();
  if (!(await sessionUserId())) return <PublicBar />;
  return (
    <>
      <PublicBar signedIn />
      <aside data-app-shell className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-border bg-paper px-4 py-6 lg:flex">
        <div className="px-3">
          <Logo />
        </div>
        <SidebarLinks />
        <div className="mt-auto flex flex-col gap-3 px-1">
          <PaperBadge className="whitespace-normal text-center leading-snug" />
          <Link href="/verify" className="px-3 text-sm text-ink-soft hover:text-forest">
            Verify
          </Link>
          <SignOutButton className="px-3 text-left text-sm text-ink-soft hover:text-forest" />
        </div>
      </aside>
      <TabBar />
    </>
  );
}
