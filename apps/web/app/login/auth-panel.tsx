"use client";

import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api, errText } from "@/lib/client/http";

const noopSubscribe = () => () => {};

export function AuthPanel() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supported = useSyncExternalStore(noopSubscribe, browserSupportsWebAuthn, () => true);

  async function run(fn: () => Promise<{ next: string }>) {
    setBusy(true);
    setError(null);
    try {
      router.push((await fn()).next);
      router.refresh();
    } catch (e) {
      setError(errText(e));
      setBusy(false);
    }
  }

  const register = () =>
    run(async () => {
      const optionsJSON = await api<Parameters<typeof startRegistration>[0]["optionsJSON"]>("/api/auth/register/options", { name });
      return api("/api/auth/register/verify", await startRegistration({ optionsJSON }));
    });

  const login = () =>
    run(async () => {
      const optionsJSON = await api<Parameters<typeof startAuthentication>[0]["optionsJSON"]>("/api/auth/login/options", {});
      return api("/api/auth/login/verify", await startAuthentication({ optionsJSON }));
    });

  return (
    <Card as="section" aria-labelledby="login-h" className="w-full max-w-sm p-8">
      <h1 id="login-h" className="title">
        Sign in
      </h1>
      {!supported && (
        <p role="note" className="mt-5 flex gap-2 rounded-2xl border border-dashed border-fg/40 p-4 text-sm">
          <span aria-hidden className="font-semibold">!</span>
          <span>This browser can&apos;t use passkeys.</span>
        </p>
      )}

      <Button size="lg" className="mt-8 w-full" loading={busy} disabled={!supported} onClick={() => void login()}>
        Sign in with passkey
      </Button>

      <div className="my-7 flex items-center gap-3 text-xs text-fg-soft" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        or create an account
        <span className="h-px flex-1 bg-border" />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void register();
        }}
      >
        <label className="sr-only" htmlFor="name">
          Your name
        </label>
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          required
          autoComplete="nickname"
          className="h-12 w-full rounded-full border border-border bg-bg px-5 outline-none focus:border-fg/40"
          placeholder="Your name"
        />
        <Button type="submit" variant="secondary" size="lg" className="mt-3 w-full" loading={busy} disabled={!name.trim() || !supported}>
          Create passkey
        </Button>
      </form>
      {error && (
        <p role="alert" className="mt-5 flex gap-2 rounded-2xl border border-dashed border-fg/40 p-4 text-sm">
          <span aria-hidden className="font-semibold">!</span>
          <span>{error}</span>
        </p>
      )}
    </Card>
  );
}
