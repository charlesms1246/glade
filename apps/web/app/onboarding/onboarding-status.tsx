"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/client/http";

type Status = { ready: false } | { ready: true; cashUsd: string; tmLinked: boolean };

const steps = ["Create passkey", "Prepare paper account", "Start"];

/** Subtle step indicator: a dot per step joined by a thin line; the current step's name is shown beneath. */
function Steps({ current }: { current: number }) {
  return (
    <div className="mb-8">
      <ol aria-label="Onboarding steps" className="flex items-center">
        {steps.map((label, i) => (
          <li key={label} aria-current={i === current ? "step" : undefined} className="flex flex-1 items-center last:flex-none">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                i < current ? "bg-accent" : i === current ? "bg-accent shadow-[0_0_0_4px_color-mix(in_oklab,var(--accent)_25%,transparent)]" : "border border-fg-soft"
              }`}
            />
            <span className="sr-only">
              {label}
              {i < current ? " (done)" : ""}
            </span>
            {i < steps.length - 1 && <span aria-hidden className={`mx-2 h-px flex-1 ${i < current ? "bg-accent" : "bg-line"}`} />}
          </li>
        ))}
      </ol>
      <p aria-hidden className="mt-3 text-xs text-fg-soft">
        {steps[current]}
      </p>
    </div>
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
      <Card as="section" aria-labelledby="onb-h" className="relative w-full max-w-md p-9" aria-live="polite">
        <Steps current={1} />
        <h1 id="onb-h" className="title">
          Welcome to <em>Glade</em>
        </h1>
        <p className="mt-4 font-medium">Setting up your paper account…</p>
        <div aria-hidden className="mt-6 h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full w-1/3 animate-pulse rounded-full bg-accent" />
        </div>
        {slow && <p className="mt-3 text-sm text-fg-soft">Taking longer than usual.</p>}
        {error && (
          <p className="mt-4 flex gap-2 rounded-2xl border border-dashed border-fg/40 p-4 text-sm text-alert">
            <span aria-hidden className="font-semibold">!</span>
            <span>{error}</span>
          </p>
        )}
      </Card>
    );
  }

  return (
    <Card as="section" aria-labelledby="onb-h" className="relative w-full max-w-md p-9" aria-live="polite">
      <Steps current={2} />
      <h1 id="onb-h" className="hero-num text-6xl text-fg">
        {usd(status.cashUsd)}
      </h1>
      <p className="mt-2 text-sm text-fg-soft">Paper USDC</p>
      <p className="mt-4 text-sm text-fg-soft">Taking you to Buy…</p>
      <p className="mt-2 text-xs text-fg-soft">True Markets account: {status.tmLinked ? "linked" : "pending"}</p>
      <div className="mt-8 flex flex-col gap-3">
        <Button href="/buy" size="lg" className="w-full">
          Buy a stock to protect
        </Button>
        <Button href="/home" variant="secondary" size="lg" className="w-full">
          Go to home
        </Button>
      </div>
    </Card>
  );
}
