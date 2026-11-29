import { Suspense } from "react";
import { RequireUser } from "@/components/shell/require-user";

/** Signed-in only: signed-out visitors see this on the landing page instead. */
export default function Layout({ children }: LayoutProps<"/verify">) {
  return (
    <Suspense fallback={null}>
      <RequireUser>{children}</RequireUser>
    </Suspense>
  );
}
