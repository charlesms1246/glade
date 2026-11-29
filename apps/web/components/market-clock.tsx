"use client";

import { useEffect, useState } from "react";

function until(iso: string, now: number): string {
  let s = Math.max(0, Math.floor((Date.parse(iso) - now) / 1000));
  const d = Math.floor(s / 86400);
  s -= d * 86400;
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  return d > 0 ? `${d}d ${h}h ${m}m` : h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

const nyTime = (iso: string) =>
  new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

const kindLabel = { overnight: "overnight", weekend: "weekend", holiday: "holiday" } as const;

/**
 * NYSE status pill with a live countdown. Pass `now` (the server's render time, ISO) so the first client render
 * matches the server HTML; the clock switches to the browser time right after mount.
 */
export function MarketClock(props: { open: boolean; nextOpen: string; nextClose: string; kind: keyof typeof kindLabel | null; now?: string }) {
  const [now, setNow] = useState(() => (props.now ? Date.parse(props.now) : Date.now()));
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  // The server snapshot goes stale once the boundary passes; prompt a refresh instead of showing a negative clock.
  const target = props.open ? props.nextClose : props.nextOpen;
  const passed = Date.parse(target) <= now;

  return (
    <div className="inline-flex items-center gap-3 whitespace-nowrap rounded-full border border-line bg-raised/60 px-4 py-2 text-sm">
      {/* Open: solid lime dot. Closed: hollow ring, so the state does not rely on colour. */}
      <span
        aria-hidden
        className={`h-2 w-2 shrink-0 rounded-full ${props.open ? "bg-accent" : "border border-current opacity-70"}`}
      />
      {passed ? (
        <span>Market status changed. Refresh.</span>
      ) : props.open ? (
        <span>
          NYSE open · closes {nyTime(props.nextClose)} ET · <span className="num">{until(props.nextClose, now)}</span>
        </span>
      ) : (
        <span>
          NYSE closed{props.kind ? ` (${kindLabel[props.kind]})` : ""} · opens {nyTime(props.nextOpen)} ET ·{" "}
          <span className="num">{until(props.nextOpen, now)}</span>
        </span>
      )}
    </div>
  );
}
