import { connection } from "next/server";
import { Suspense } from "react";
import { Pill } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { SectionLabel } from "@/components/ui/section-label";
import { Skeleton } from "@/components/ui/skeleton";
import { Stat } from "@/components/ui/stat";
import { apiCallStats, recentOrders, verifyStats } from "@/lib/server/verify";

const REPO = "https://github.com/charlesms1246/glade/blob/main";

const endpoints = [
  ["GET /v1/defi/market/prices", "spot and perp prices for plans, fills and Bell", "live"],
  ["GET /v1/defi/market/prices/history", "1m–1d history with as_of: Bell snapshots, calibration, replay, reports", "live"],
  ["GET /v1/defi/market/market-data/perp/history", "hourly perp funding for replay costs", "live"],
  ["wss /v1/defi/market", "price ticks that feed the paper venue and Floor", "live"],
  ["GET /v1/gateway/assets", "stock and perp catalog, max leverage, hourly funding", "live"],
  ["POST /v1/auth/api-key/token", "org token (ES256 challenge), cached, re-minted at 55 min", "live"],
  ["POST /v1/account/organizations/{org}/users", "a Gateway user per Glade user, each with its own signer key", "live"],
  ["POST /v1/gateway/orders → /execute", "hedge and buy orders, stamped with the user's P-256 signer", "paper"],
  ["GET /v1/gateway/portfolio, /positions, /orders/{id}", "holdings, positions, liquidation price, fills", "paper"],
] as const;

const guards = [
  ["packages/tm-client/src/money-guard.ts", "throws on any production write except token, user creation and quotes, before any request is sent"],
  ["apps/worker/src/executor/guard.ts", "the executor runs only against the paper venue; production orders are refused"],
  ["packages/engine/src/mandate.ts", "signing policy: short or reduce-only perps only, no transfers, caps"],
  ["apps/worker/src/policy/authorize.ts", "every order needs a verified passkey approval of that leg, or an authentic signed mandate"],
  ["packages/paper/src/venue.ts", "paper venue: same API shapes, verifies each stamp, fills at live prices"],
] as const;

const evidence = [
  ["replay-NVDA-90d-f0.85.json", "Floor replayed hourly on 90 days of NVDA prices"],
  ["replay-NVDA-30d-f0.85.json", "the same over 30 days"],
  ["replay-NVDA-30d-f0.9-ratchet.json", "30 days with a 90% ratcheting target"],
  ["bell-calibration-NVDA.json", "Bell estimate error measured on past closures"],
] as const;

const STATUS_TEXT: Record<string, string> = { done: "filled", failed: "failed", rejected: "refused by policy", pending: "queued", executing: "in progress" };

function Badge({ s }: { s: string }) {
  return <Pill tone={s === "live" ? "forest" : "moss"}>{s}</Pill>;
}

const layers = [
  { n: 1, title: "tm-client guard", where: "packages/tm-client", what: "Throws on any production write (orders, executes, transfers) before a request is sent." },
  { n: 2, title: "Executor guard", where: "apps/worker", what: "The executor runs only against the paper venue and refuses a production environment." },
  { n: 3, title: "Mandate check", where: "packages/engine", what: "Signing policy: short or reduce-only perps only, no spot, no transfers, leverage caps." },
] as const;

function Layers() {
  return (
    <ol className="grid gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr] md:items-stretch" aria-label="Three layers that refuse real-money orders, in order">
      {layers.flatMap((l, i) => [
        <li key={l.n} className="contents">
          <Card as="div" className="h-full">
            <p className="label text-forest">Layer {l.n}</p>
            <h3 className="headline mt-2">{l.title}</h3>
            <p className="num mt-1 text-xs text-ink-soft">{l.where}</p>
            <p className="mt-3 text-sm text-ink-soft">{l.what}</p>
          </Card>
        </li>,
        ...(i < layers.length - 1
          ? [
              <li key={`a${l.n}`} aria-hidden className="flex items-center justify-center text-forest">
                <span className="rotate-90 text-xl md:rotate-0">→</span>
              </li>,
            ]
          : []),
      ])}
    </ol>
  );
}

const th = "label whitespace-nowrap py-2 pr-4 font-medium";
const thr = `${th} text-right`;
const classes = ["2xx", "4xx", "5xx"] as const;
const ts = (iso: string) => iso.slice(0, 19).replace("T", " ");

async function Evidence() {
  await connection();
  const [orders, api] = await Promise.all([recentOrders(), apiCallStats()]);
  const split = (o: Record<string, number>) => classes.map((c) => `${o[c] ?? 0}`).join(" / ");
  return (
    <>
      <section className="mt-14" aria-labelledby="orders-h">
        <SectionLabel n={2}>Recent orders</SectionLabel>
        <h2 id="orders-h" className="title mt-2">
          Recent orders
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-ink-soft">
          The last 20 orders across all users, anonymous. Paper fills on live True Markets prices (no real money), so there is
          no on-chain explorer link.
        </p>
        <div className="mt-4">
          {orders.length === 0 ? (
            <EmptyState title="No orders yet" />
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[40rem] text-left text-sm">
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
                    <th scope="col" className="label whitespace-nowrap py-2 font-medium">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((r, i) => (
                    <tr key={`${r.at}-${i}`} className="border-t border-border">
                      <td className="num whitespace-nowrap py-2 pr-4 text-xs">{ts(r.at)}</td>
                      <td className="py-2 pr-4 font-medium">{r.symbol}</td>
                      <td className="py-2 pr-4">{r.side}</td>
                      <td className="num py-2 pr-4 text-right">{r.qty}</td>
                      <td className="num py-2 pr-4 text-right">{r.price ? `$${Number(r.price).toFixed(2)}` : "—"}</td>
                      <td className="py-2 pr-4">{r.status}</td>
                      <td className="py-2 pr-4">{r.reduceOnly ? "yes" : "no"}</td>
                      <td className="py-2">{r.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      </section>

      <section className="mt-14" aria-labelledby="calls-h">
        <SectionLabel n={3}>True Markets API calls</SectionLabel>
        <h2 id="calls-h" className="title mt-2">
          True Markets API calls
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-ink-soft">
          Environment: <strong className="text-ink">{api.env === "prod" ? "production, read-only" : "UAT, paper funds"}</strong>.
          Calls made by the Glade worker, counted by endpoint (no ids, queries or payloads are stored). Today (UTC):{" "}
          <span className="num">{api.todayTotal}</span> · since launch: <span className="num">{api.total}</span>. Columns show
          2xx / 4xx / 5xx.
        </p>
        <div className="mt-4">
          {api.rows.length === 0 ? (
            <EmptyState title="No calls recorded yet" />
          ) : (
            <Card className="overflow-x-auto">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <caption className="sr-only">API calls by endpoint, split 2xx / 4xx / 5xx</caption>
                <thead>
                  <tr>
                    <th scope="col" className={th}>Endpoint</th>
                    <th scope="col" className={thr}>Today</th>
                    <th scope="col" className="label whitespace-nowrap py-2 text-right font-medium">Since launch</th>
                  </tr>
                </thead>
                <tbody>
                  {api.rows.map((r) => (
                    <tr key={`${r.method} ${r.route}`} className="border-t border-border">
                      <td className="num py-2 pr-4 text-xs">
                        {r.method} {r.route}
                      </td>
                      <td className="num whitespace-nowrap py-2 pr-4 text-right text-xs">{split(r.today)}</td>
                      <td className="num whitespace-nowrap py-2 text-right text-xs">{split(r.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </div>
      </section>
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
      <Card>
        <dl className="grid grid-cols-2 gap-6 lg:grid-cols-4">
          {stats.map(([label, n]) => (
            <Stat key={label} label={label} value={n} />
          ))}
        </dl>
        <p className="mt-5 border-t border-border pt-4 text-sm text-ink-soft">
          Orders by outcome: {intents.map(([s, n]) => `${n} ${STATUS_TEXT[s] ?? s}`).join(" · ") || "none yet"}.
        </p>
      </Card>

      <h3 className="headline mt-8">Last 10 paper fills</h3>
      <div className="mt-4">
        {v.recent.length === 0 ? (
          <EmptyState title="No fills yet" />
        ) : (
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <caption className="sr-only">Last 10 paper fills</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>Time (UTC)</th>
                  <th scope="col" className={th}>Mode</th>
                  <th scope="col" className={th}>Order</th>
                  <th scope="col" className={thr}>Qty</th>
                  <th scope="col" className={thr}>Price</th>
                  <th scope="col" className="label py-2 text-right font-medium">Fee</th>
                </tr>
              </thead>
              <tbody>
                {v.recent.map((r) => (
                  <tr key={`${r.at}-${r.symbol}-${r.qty}`} className="border-t border-border">
                    <td className="num whitespace-nowrap py-2 pr-4 text-xs">{ts(r.at)}</td>
                    <td className="py-2 pr-4">{r.mode}</td>
                    <td className="py-2 pr-4">
                      {r.side} {r.symbol} {r.instrument}
                    </td>
                    <td className="num py-2 pr-4 text-right">{r.qty}</td>
                    <td className="num py-2 pr-4 text-right">{r.price ? `$${Number(r.price).toFixed(2)}` : "—"}</td>
                    <td className="num py-2 text-right">{r.fee ? `$${Number(r.fee).toFixed(4)}` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    </>
  );
}

export default function VerifyPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <PageHeader
        label="Verify · for judges"
        title={
          <>
            Check it <em>yourself</em>
          </>
        }
        description={
          <>
            Market data comes live from True Markets production. Execution runs on a paper venue that mirrors the Gateway order
            API and fills at those live prices: <strong className="text-ink">no real money</strong>. Production orders are
            refused in code, at every layer listed below.
          </>
        }
      />

      <section className="mt-10" aria-labelledby="live-h">
        <SectionLabel n={1}>Live stats</SectionLabel>
        <h2 id="live-h" className="sr-only">
          Live stats
        </h2>
        <div className="mt-4">
          <Suspense fallback={<Skeleton className="h-40 w-full" />}>
            <Live />
          </Suspense>
        </div>
      </section>

      <Suspense fallback={<Skeleton className="mt-14 h-40 w-full" />}>
        <Evidence />
      </Suspense>

      <section className="mt-14" aria-labelledby="layers-h">
        <SectionLabel n={4}>How protection is enforced</SectionLabel>
        <h2 id="layers-h" className="title mt-2">
          Where real money is refused
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-ink-soft">
          Every order passes three independent checks. Any one of them stops a production write or a trade the mandate does not
          allow.
        </p>
        <div className="mt-5">
          <Layers />
        </div>
        <Card tone="sunken" className="mt-5">
          <p className="label">Source</p>
          <ul className="mt-3 space-y-2 text-sm">
            {guards.map(([path, what]) => (
              <li key={path}>
                <a href={`${REPO}/${path}`} className="num break-all text-xs text-forest underline underline-offset-2" target="_blank" rel="noreferrer">
                  {path}
                </a>{" "}
                <span className="text-ink-soft">· {what}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="mt-14" aria-labelledby="endpoints-h">
        <SectionLabel n={5}>Endpoints</SectionLabel>
        <h2 id="endpoints-h" className="title mt-2">
          True Markets endpoints
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-ink-soft">
          All calls go through one typed client generated from the published OpenAPI specs. &ldquo;Live&rdquo;: called against
          True Markets now. &ldquo;Paper&rdquo;: the same request and response shapes, served by the paper venue.
        </p>
        <Card className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <caption className="sr-only">True Markets endpoints, what they are used for, and live or paper status</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>Endpoint</th>
                <th scope="col" className={th}>Used for</th>
                <th scope="col" className="label py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map(([ep, use, st]) => (
                <tr key={ep} className="border-t border-border">
                  <td className="num py-3 pr-4 text-xs">{ep}</td>
                  <td className="py-3 pr-4 text-ink-soft">{use}</td>
                  <td className="py-3">
                    <Badge s={st} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section className="mt-14" aria-labelledby="evidence-h">
        <SectionLabel n={6}>Evidence</SectionLabel>
        <h2 id="evidence-h" className="title mt-2">
          Evidence from live market data
        </h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {evidence.map(([file, what]) => (
            <li key={file}>
              <a href={`/evidence/${file}`} className="block h-full rounded-2xl border border-border bg-surface p-5 transition-colors hover:bg-sand">
                <span className="num break-all text-xs text-forest underline underline-offset-2">{file}</span>
                <span className="mt-2 block text-sm text-ink-soft">{what}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
