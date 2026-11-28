import type { ReactNode } from "react";
import { SectionLabel } from "./section-label";

/** Page title block: optional mono label, h1 title, description and a right-aligned actions slot. */
export function PageHeader({ label, title, description, actions }: { label?: string; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
      <div className="min-w-0">
        {label && <SectionLabel className="mb-3">{label}</SectionLabel>}
        <h1 className="title">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-ink-soft">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}
