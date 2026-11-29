import type { ReactNode } from "react";

/** Page title block: h1 title, description and a right-aligned actions slot. */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex items-end justify-between gap-x-8 gap-y-4 px-2 pt-4">
      <div className="min-w-0">
        <h1 className="title">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-fg-soft">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-3">{actions}</div>}
    </header>
  );
}
