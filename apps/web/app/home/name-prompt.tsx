"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api, errText } from "@/lib/client/http";

/** Shown in the Home title when the account has no name yet. */
export function NamePrompt() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="mt-4 flex items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          await api("/api/profile", { name });
          router.refresh();
        } catch (err) {
          setError(errText(err));
          setBusy(false);
        }
      }}
    >
      <label htmlFor="display-name" className="sr-only">
        Your name
      </label>
      <input
        id="display-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        placeholder="What should we call you?"
        className="h-10 w-72 rounded-full border border-border bg-surface px-4 text-sm outline-none focus:border-fg/40"
      />
      <Button type="submit" size="sm" loading={busy} disabled={!name.trim()}>
        Save
      </Button>
      {error && <span className="text-sm text-fg-soft">{error}</span>}
    </form>
  );
}
