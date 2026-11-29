import Link from "next/link";
import { connection } from "next/server";
import { sessionUserId } from "@/lib/server/session";
import { SidebarLinks, SignOutButton } from "./nav";
import { SignedInChrome } from "./signed-in-chrome";
import { GladeWordmark } from "./glade-wordmark";


export const Logo = ({ size = "md" }: { size?: "sm" | "md" }) => (
  <Link href="/" aria-label="Glade home" className="inline-flex items-center text-fg">
    <GladeWordmark className={size === "sm" ? "h-[2.1rem] w-auto" : "h-[2.8rem] w-auto"} />
  </Link>
);

/**
 * Public pages carry no navbar: the logo sits top left and the app button top right (left of the theme button).
 * Sections on the landing page are reached from its own quick-scroll list (see app/section-nav.tsx).
 */
export function PublicBar({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <header className="public-bar pointer-events-none fixed inset-x-0 top-4 z-50 flex items-center justify-between pl-6 pr-[4.25rem]">
      <span className="pointer-events-auto">
        <Logo size="sm" />
      </span>
      <Link
        href={signedIn ? "/home" : "/login"}
        className="pointer-events-auto inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-bold text-on-accent transition-colors hover:bg-accent/85"
      >
        {signedIn ? "Open app" : "Sign in"}
      </Link>
    </header>
  );
}

/** Left sidebar of the signed-in app. The `data-app-shell` marker lets the stylesheet make room for it. */
function Sidebar() {
  return (
    <aside data-app-shell className="fixed inset-y-3.5 left-3.5 z-20 flex w-60 flex-col rounded-[22px] bg-surface px-4 py-6">
      <div className="px-3">
        <Logo />
      </div>
      <SidebarLinks />
      <div className="mt-auto px-1">
        <SignOutButton className="rounded-xl px-3 py-2 text-sm text-fg-soft transition-colors hover:bg-raised hover:text-fg" />
      </div>
    </aside>
  );
}

/** Signed out: the floating public bar. Signed in: the sidebar, except on the landing page, which keeps the public bar. */
export async function Chrome() {
  // Session checks compare against the clock, so this renders per request.
  await connection();
  if (!(await sessionUserId())) return <PublicBar />;
  return <SignedInChrome landing={<PublicBar signedIn />} app={<Sidebar />} />;
}
