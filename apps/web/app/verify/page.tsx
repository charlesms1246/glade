import { connection } from "next/server";
import { Suspense } from "react";
import { Pill } from "@/components/ui/badge";
import { Bento, Tile } from "@/components/ui/bento";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { apiCallStats, recentOrders, verifyStats } from "@/lib/server/verify";

const REPO = "https://github.com/charlesms1246/glade/blob/main";

const endpoints = [
  ["GET /v1/defi/market/prices", "spot and perp prices for plans, fills and Overnight", "live"],
  ["GET /v1/defi/market/prices/history", "1m–1d history with as_of: Overnight snapshots, calibration, replay, reports", "live"],
  ["GET /v1/defi/market/market-data/perp/history", "hourly perp funding for replay costs", "live"],
  ["wss /v1/defi/market", "price ticks that feed the paper venue and Limit", "live"],
  ["GET /v1/gateway/assets", "stock and perp catalog, max leverage, hourly funding", "live"],
  ["POST /v1/auth/api-key/token", "org token (ES256 challenge), cached, re-minted at 55 min", "live"],
  ["POST /v1/account/organizations/{org}/users", "a Gateway user per Glade user, each with its own signer key", "live"],
  ["POST /v1/gateway/orders → /execute", "hedge and buy orders, stamped with the user's P-256 signer", "paper"],
  ["GET /v1/gateway/portfolio, /positions, /orders/{id}", "holdings, positions, liquidation price, fills", "paper"],
] as const;

const guards = [
  "packages/tm-client/src/money-guard.ts",
  "apps/worker/src/executor/guard.ts",
  "packages/engine/src/mandate.ts",
  "apps/worker/src/policy/authorize.ts",
  "packages/paper/src/venue.ts",
] as const;

const evidence = [
  ["replay-NVDA-90d-f0.85.json", "Limit replayed hourly on 90 days of NVDA prices"],
  ["replay-NVDA-30d-f0.85.json", "the same over 30 days"],
  ["replay-NVDA-30d-f0.9-ratchet.json", "30 days with a 90% ratcheting target"],
  ["bell-calibration-NVDA.json", "Overnight estimate error measured on past closures"],
] as const;

const STATUS_TEXT: Record<string, string> = { done: "filled", failed: "failed", rejected: "refused by policy", pending: "queued", executing: "in progress" };

function Badge({ s }: { s: string }) {
  return <Pill tone={s === "live" ? "neutral" : "outline"}>{s}</Pill>;
}

const layers = [
  { title: "tm-client guard", where: "packages/tm-client", what: "Throws on any production write (orders, executes, transfers) before a request is sent." },
  { title: "Executor guard", where: "apps/worker", what: "The executor runs only against the paper venue and refuses a production environment." },
  { title: "Mandate check", where: "packages/engine", what: "Signing policy: short or reduce-only perps only, no spot, no transfers, leverage caps." },
] as const;

function Layers() {
  return (
    <ol className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-stretch gap-3" aria-label="Three layers that refuse real-money orders, in order">
      {layers.flatMap((l, i) => [
        <li key={l.title} className="flex flex-col rounded-2xl border border-border bg-bg p-5">
          <h3 className="headline">{l.title}</h3>
          <p className="num mt-1 text-xs text-fg-soft">{l.where}</p>
          <p className="mt-3 text-sm leading-relaxed text-fg-soft">{l.what}</p>
        </li>,
        ...(i < layers.length - 1
          ? [
              <li key={`a${l.title}`} aria-hidden className="flex items-center justify-center text-xl text-fg-soft">
                →
              </li>,
            ]
          : []),
      ])}
    </ol>
  );
}

const th = "label whitespace-nowrap pb-3 pr-4 font-medium";
const thr = `${th} text-right`;
const td = "py-2.5 pr-4";
const classes = ["2xx", "4xx", "5xx"] as const;
const ts = (iso: string) => iso.slice(0, 19).replace("T", " ");
const price = (v: string | null | undefined, dp = 2) => (v ? `$${Number(v).toFixed(dp)}` : "—");

/** Round symbol chip for table rows. */
function Chip({ symbol }: { symbol: string }) {
  return (
    <span aria-hidden className="num grid h-7 w-7 shrink-0 place-items-center rounded-full border border-border bg-raised text-[0.625rem] font-semibold">
      {symbol.slice(0, 2)}
    </span>
  );
}

/** Tile heading row: heading on the left, optional figure on the right. */
function Head({ id, title, meta }: { id: string; title: string; meta?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 id={id} className="headline">
        {title}
      </h2>
      {meta ? <p className="num text-xs text-fg-soft">{meta}</p> : null}
    </div>
  );
}

async function Evidence() {
  await connection();
  const [orders, api] = await Promise.all([recentOrders(), apiCallStats()]);
  const split = (o: Record<string, number>) => classes.map((c) => `${o[c] ?? 0}`).join(" / ");
  return (
    <>
      <Tile as="section" col={12} aria-labelledby="orders-h" className="gap-5">
        <Head id="orders-h" title="Recent orders" meta="last 20 · all users · anonymous" />
        {orders.length === 0 ? (
          <EmptyState title="No orders yet" />
        ) : (
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Last 20 paper orders</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>Time (UTC)</th>
                <th scope="col" className={th}>Symbol</th>
                <th scope="col" className={th}>Side</th>
                <th scope="col" className={thr}>Qty</th>
                <th scope="col" className={thr}>Fill price</th>
                <th scope="col" className={th}>Status</th>
                <th scope="col" className={th}>Reduce-only</th>
                <th scope="col" className="label whitespace-nowrap pb-3 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((r, i) => (
                <tr key={`${r.at}-${i}`} className="border-t border-border">
                  <td className={`num whitespace-nowrap text-xs text-fg-soft ${td}`}>{ts(r.at)}</td>
                  <td className={td}>
                    <span className="inline-flex items-center gap-2.5 font-medium">
                      <Chip symbol={r.symbol} />
                      {r.symbol}
                    </span>
                  </td>
                  <td className={td}>{r.side}</td>
                  <td className={`num text-right ${td}`}>{r.qty}</td>
                  <td className={`num text-right ${td}`}>{price(r.price)}</td>
                  <td className={td}>{r.status}</td>
                  <td className={td}>{r.reduceOnly ? "yes" : "no"}</td>
                  <td className="py-2.5 text-fg-soft">{r.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Tile>

      <Tile as="section" col={6} aria-labelledby="calls-h" className="gap-5">
        <Head id="calls-h" title="True Markets API calls" meta={`${api.env === "prod" ? "production, read-only" : "UAT, paper funds"} · 2xx / 4xx / 5xx`} />
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-raised p-4">
            <p className="label">Today (UTC)</p>
            <p className="hero-num mt-2 text-3xl">{api.todayTotal.toLocaleString("en-US")}</p>
          </div>
          <div className="rounded-2xl bg-raised p-4">
            <p className="label">Since launch</p>
            <p className="hero-num mt-2 text-3xl">{api.total.toLocaleString("en-US")}</p>
          </div>
        </div>
        {api.rows.length === 0 ? (
          <EmptyState title="No calls recorded yet" />
        ) : (
          <table className="w-full text-left text-sm">
            <caption className="sr-only">API calls by endpoint, split 2xx / 4xx / 5xx</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>Endpoint</th>
                <th scope="col" className={thr}>Today</th>
                <th scope="col" className="label whitespace-nowrap pb-3 text-right font-medium">Since launch</th>
              </tr>
            </thead>
            <tbody>
              {api.rows.map((r) => (
                <tr key={`${r.method} ${r.route}`} className="border-t border-border">
                  <td className="num break-all py-2.5 pr-4 text-xs">
                    {r.method} {r.route}
                  </td>
                  <td className="num whitespace-nowrap py-2.5 pr-4 text-right text-xs">{split(r.today)}</td>
                  <td className="num whitespace-nowrap py-2.5 text-right text-xs">{split(r.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Tile>
    </>
  );
}

async function Live() {
  await connection();
  const v = await verifyStats();
  const intents = Object.entries(v.intents).sort((a, b) => b[1] - a[1]);
  const stats: [string, number][] = [
    ["Gateway users linked", v.gatewayUsers],
    ["Paper accounts", v.paperAccounts],
    ["Paper orders filled", v.completedOrders],
    ["Approved orders", Object.values(v.intents).reduce((a, b) => a + b, 0)],
  ];
  return (
    <>
      <h2 id="live-h" className="sr-only">
        Live stats
      </h2>
      {stats.map(([label, n]) => (
        <Tile key={label} col={3} className="justify-between gap-8">
          <p className="label">{label}</p>
          <p className="hero-num text-5xl">{n.toLocaleString("en-US")}</p>
        </Tile>
      ))}

      <Tile as="section" col={8} aria-labelledby="fills-h" className="gap-5">
        <Head id="fills-h" title="Last 10 paper fills" />
        {v.recent.length === 0 ? (
          <EmptyState title="No fills yet" />
        ) : (
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Last 10 paper fills</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>Time (UTC)</th>
                <th scope="col" className={th}>Mode</th>
                <th scope="col" className={th}>Order</th>
                <th scope="col" className={thr}>Qty</th>
                <th scope="col" className={thr}>Price</th>
                <th scope="col" className="label whitespace-nowrap pb-3 text-right font-medium">Fee</th>
              </tr>
            </thead>
            <tbody>
              {v.recent.map((r) => (
                <tr key={`${r.at}-${r.symbol}-${r.qty}`} className="border-t border-border">
                  <td className={`num whitespace-nowrap text-xs text-fg-soft ${td}`}>{ts(r.at)}</td>
                  <td className={td}>{r.mode}</td>
                  <td className={td}>
                    <span className="inline-flex items-center gap-2.5">
                      <Chip symbol={r.symbol} />
                      <span>
                        {r.side} {r.symbol} {r.instrument}
                      </span>
                    </span>
                  </td>
                  <td className={`num text-right ${td}`}>{r.qty}</td>
                  <td className={`num text-right ${td}`}>{price(r.price)}</td>
                  <td className="num py-2.5 text-right">{price(r.fee, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Tile>

      <Tile as="section" col={4} tone="sunken" aria-labelledby="outcomes-h" className="gap-5">
        <Head id="outcomes-h" title="Orders by outcome" />
        {intents.length === 0 ? (
          <p className="text-sm text-fg-soft">None yet.</p>
        ) : (
          <dl className="divide-y divide-border">
            {intents.map(([s, n]) => (
              <div key={s} className="flex items-baseline justify-between gap-4 py-3 first:pt-0">
                <dt className="text-sm text-fg-soft">{STATUS_TEXT[s] ?? s}</dt>
                <dd className="num text-xl font-medium">{n.toLocaleString("en-US")}</dd>
              </div>
            ))}
          </dl>
        )}
      </Tile>
    </>
  );
}

export default function VerifyPage() {
  return (
    <div className="p-3.5">
      <Bento>
        <Tile col={12} className="justify-end p-9">
          <h1 className="display-lg">
            Check it <em>yourself</em>
          </h1>
        </Tile>

        <Suspense
          fallback={
            <>
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="col-span-3 h-36 rounded-3xl" />
              ))}
            </>
          }
        >
          <Live />
        </Suspense>

        <Suspense fallback={<Skeleton className="col-span-12 h-64 rounded-3xl" />}>
          <Evidence />
        </Suspense>

        <Tile as="section" col={6} aria-labelledby="endpoints-h" className="gap-5">
          <Head id="endpoints-h" title="True Markets endpoints" />
          <table className="w-full text-left text-sm">
            <caption className="sr-only">True Markets endpoints, what they are used for, and live or paper status</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>Endpoint</th>
                <th scope="col" className={th}>Used for</th>
                <th scope="col" className="label pb-3 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map(([ep, use, st]) => (
                <tr key={ep} className="border-t border-border align-top">
                  <td className="num py-3 pr-4 text-xs">{ep}</td>
                  <td className="py-3 pr-4 text-xs text-fg-soft">{use}</td>
                  <td className="py-3 text-right">
                    <Badge s={st} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tile>

        <Tile as="section" col={8} aria-labelledby="layers-h" className="gap-6 p-8">
          <h2 id="layers-h" className="title">
            Where real money is <em>refused</em>
          </h2>
          <Layers />
        </Tile>
        <Tile as="section" col={4} tone="sunken" aria-labelledby="source-h" className="gap-4">
          <h2 id="source-h" className="headline">
            Source
          </h2>
          <ul className="space-y-3 text-sm">
            {guards.map((path) => (
              <li key={path}>
                <a href={`${REPO}/${path}`} className="num break-all text-xs text-accent-ink underline underline-offset-2" target="_blank" rel="noreferrer">
                  {path}
                </a>
              </li>
            ))}
          </ul>
        </Tile>

        <Tile as="section" col={12} aria-labelledby="evidence-h" className="gap-5">
          <h2 id="evidence-h" className="headline">
            Evidence from live market data
          </h2>
          <ul className="grid grid-cols-4 gap-3">
            {evidence.map(([file, what]) => (
              <li key={file}>
                <a href={`/evidence/${file}`} className="block h-full rounded-2xl border border-border bg-bg p-5 transition-colors hover:bg-raised">
                  <span className="num break-all text-xs text-accent-ink underline underline-offset-2">{file}</span>
                  <span className="mt-2 block text-sm text-fg-soft">{what}</span>
                </a>
              </li>
            ))}
          </ul>
        </Tile>
      </Bento>
    </div>
  );
}
