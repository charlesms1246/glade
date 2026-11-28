"use client";

import { browserSupportsWebAuthn, startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionLabel } from "@/components/ui/section-label";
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
    <Card as="section" aria-labelledby="login-h" className="w-full max-w-md sm:p-8">
      <SectionLabel>Paper trading · no real money</SectionLabel>
      <h1 id="login-h" className="title mt-2">Sign in to Glade</h1>
      <p className="mt-3 text-sm text-ink-soft">
        Glade runs on paper trading: balances and fills are simulated at live True Markets prices. No real money moves.
      </p>

      <div className="mt-5 rounded-xl bg-sand p-4 text-sm">
        <p className="font-medium">Why a passkey?</p>
        <p className="mt-1 text-ink-soft">
          Your device (fingerprint, face or screen lock) holds the key. There is no password or email to leak, and the same
          passkey approves each hedge you confirm.
        </p>
      </div>
      {!supported && (
        <p role="note" className="mt-3 rounded-xl border border-rose/40 bg-rose/10 p-3 text-sm text-rose">
          This browser or device does not support passkeys. Try a recent version of Safari, Chrome or Edge on a device with a screen lock set up.
        </p>
      )}

      <form
        className="mt-6"
        onSubmit={(e) => {
          e.preventDefault();
          void register();
        }}
      >
        <h2 className="headline">New to Glade</h2>
        <p className="mt-1 text-sm text-ink-soft">Create a passkey and get a paper account to practise with.</p>
        <label className="mt-4 block text-sm font-medium" htmlFor="name">
          Display name
        </label>
        <input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={40}
          required
          autoComplete="nickname"
          className="mt-2 h-11 w-full rounded-xl border border-border bg-paper px-4 outline-none focus:border-forest focus-visible:ring-2 focus-visible:ring-forest/30"
          placeholder="e.g. Alex"
        />
        <Button type="submit" className="mt-4 w-full" size="lg" loading={busy} disabled={!name.trim() || !supported}>
          Create passkey
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs text-ink-soft" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>

      <div>
        <h2 className="headline">Welcome back</h2>
        <p className="mt-1 text-sm text-ink-soft">Use the passkey you created on this device or synced to it.</p>
        <Button variant="secondary" size="lg" className="mt-4 w-full" loading={busy} disabled={!supported} onClick={() => void login()}>
          Sign in with passkey
        </Button>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-rose">{error}</p>}
    </Card>
  );
}
