"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionLabel } from "@/components/ui/section-label";
import { api } from "@/lib/client/http";

type Status = { ready: false } | { ready: true; cashUsd: string; tmLinked: boolean };

const steps = ["Create passkey", "Prepare paper account", "Start"];

function Steps({ current }: { current: number }) {
  return (
    <ol aria-label="Onboarding steps" className="mb-5 flex items-center gap-2 text-xs">
      {steps.map((label, i) => (
        <li key={label} aria-current={i === current ? "step" : undefined} className="flex flex-1 flex-col gap-1.5">
          <span className={`h-1 rounded-full ${i <= current ? "bg-forest" : "bg-sand-deep"}`} />
          <span className={i === current ? "font-medium text-forest-deep" : "text-ink-soft"}>
            <span className="num">{i + 1}</span> {label}
            {i < current && <span className="sr-only"> (done)</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

const usd = (v: string) => `$${Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export function OnboardingStatus() {
  const [status, setStatus] = useState<Status>({ ready: false });
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  const router = useRouter();

  // Paper trading needs only the paper account, so polling stops as soon as it exists.
  const ready = status.ready;
  useEffect(() => {
    if (ready) return;
    const slowTimer = setTimeout(() => setSlow(true), 60_000);
    let alive = true;
    const poll = async () => {
      try {
        const s = await api<Status>("/api/onboarding/status");
        if (alive) {
          setStatus(s);
          setError(null);
        }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : String(e));
      }
    };
    void poll();
    const t = setInterval(poll, 3000);
    return () => {
      alive = false;
      clearInterval(t);
      clearTimeout(slowTimer);
    };
  }, [ready]);

  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => router.push("/buy"), 2000);
    return () => clearTimeout(t);
  }, [ready, router]);

  if (!status.ready) {
    return (
      <Card as="section" aria-labelledby="onb-h" className="w-full max-w-md sm:p-8" aria-live="polite">
        <Steps current={1} />
        <h1 id="onb-h" className="title">Welcome to Glade</h1>
        <p className="mt-3 font-medium">Setting up your paper account…</p>
        <p className="mt-2 text-sm text-ink-soft">
          Your passkey is set. Glade is creating your paper account and funding it with paper USDC. This usually takes a few seconds.
        </p>
        <div aria-hidden className="mt-5 h-1.5 overflow-hidden rounded-full bg-sand-deep">
          <div className="h-full w-1/3 animate-pulse rounded-full bg-forest" />
        </div>
        {slow && <p className="mt-3 text-sm text-ink-soft">This is taking longer than usual. You can leave this page open or check back in a minute.</p>}
        {error && <p className="mt-3 text-sm text-rose">{error}</p>}
      </Card>
    );
  }

  return (
    <Card as="section" aria-labelledby="onb-h" className="w-full max-w-md sm:p-8" aria-live="polite">
      <Steps current={2} />
      <SectionLabel>Paper account ready</SectionLabel>
      <h1 id="onb-h" className="num mt-2 font-display text-4xl text-forest-deep">{usd(status.cashUsd)}</h1>
      <p className="label mt-1">paper USDC</p>
      <p className="mt-4 text-sm text-ink-soft">Simulated funds for practice. Prices are live; no real money moves. Taking you to Buy…</p>
      <p className="mt-2 text-xs text-ink-soft">
        True Markets account: {status.tmLinked ? "linked" : "pending (optional; paper trading works without it)"}
      </p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <Button href="/buy" size="lg">Buy a stock to protect</Button>
        <Button href="/home" variant="secondary" size="lg">Go to home</Button>
      </div>
    </Card>
  );
}
