<div align="center">
<img width="120" alt="Glade" src="./apps/web/app/icon.svg" />

# Glade

### **Protection for tokenized stocks, around the clock: hedge a holding, keep a loss limit and see the opening price before the bell, on the True Markets Gateway API**

<br>

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-c6f24e?style=flat-square)](./LICENSE)
[![Paper trading](https://img.shields.io/badge/Execution-Paper_trading-222222?style=flat-square)](#safety-model)
[![True Markets Gateway API](https://img.shields.io/badge/API-True_Markets_Gateway-222222?style=flat-square)](#sponsor-integration-true-markets-gateway-api)
[![Passkeys](https://img.shields.io/badge/Approvals-Passkeys_(WebAuthn)-222222?style=flat-square)](#safety-model)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-222222?style=flat-square&logo=nextdotjs&logoColor=white)](#development)
[![Node 22](https://img.shields.io/badge/Node-22+-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)](#development)
[![Tests 338](https://img.shields.io/badge/Tests-338_passing-222222?style=flat-square)](#development)
[![DevSpot · True Markets: Call for Builders](https://img.shields.io/badge/DevSpot-True_Markets:_Call_for_Builders-c6f24e?style=flat-square)](#sponsor-integration-true-markets-gateway-api)

<br>

**[Live](#live)** · **[Sponsor](#sponsor-integration-true-markets-gateway-api)** · **[Background](#the-background)** · **[What it does](#what-it-does)** · **[Use it](#use-it)** · **[Architecture](#architecture)** · **[Order flow](#order-flow)** · **[Results](#results)** · **[Safety model](#safety-model)** · **[Where it lives](#where-it-lives)** · **[Develop](#development)** · **[License](#license)**

<br><br><br>
</div>

**Glade** protects tokenized US stocks with **perpetual futures** on **[True Markets](https://truemarkets.co)**. It reads what you hold, maps each holding to its stock, and hedges it with the best-matching True Markets perp: a single-stock perp where one exists (NVDA, TSLA, AAPL, …), otherwise an index perp. Three features share one hedging engine:

- **Hedge** (`shield` in the code): one passkey approval puts a share of your holdings under a short perp. You see the size, margin, liquidation price, funding and fees before you sign. Removing it is a reduce-only buy-back.
- **Limit** (`floor`): set a target, such as 85% of what you put in, and sign a mandate once. Glade grows the short as your cushion shrinks and trims it as you recover, only inside that mandate.
- **Overnight** (`bell`): while NYSE is closed, the perp keeps trading. Glade turns its price into an **estimate** of the opening price, with an error band measured on past closures, and can hedge you until the open with an automatic unwind 5 minutes after it.

You can also **buy and sell** tokenized stocks with paper cash, at live True Markets prices.

> ### ⚠️ Paper trading · no real money · unaudited
> Market data, the asset catalog, the organization token and Gateway user creation are **live True Markets production**. Orders fill on a **paper venue** that serves the same Gateway order shapes and fills at live True Markets prices. Production orders are refused in code at three layers. A Limit is a **target, not a guarantee**, and the Overnight open is an **estimate, not a signal**. Glade has not been independently audited.

---

## Live

| | |
|---|---|
| Web app | https://glade-app-iota.vercel.app (Vercel, deployed from `main`) |
| Worker | Google Cloud VM, `europe-west1`: a systemd service, one leader at a time through a Postgres advisory lock |

---

## Sponsor integration: True Markets Gateway API

| Sponsor | Track | What Glade builds on |
|---|---|---|
| **True Markets** | **Call for Builders** | The Gateway API (organization auth, users, orders), market data REST and WebSocket, and the asset catalog |

Every True Markets call goes through one typed client, [`packages/tm-client`](./packages/tm-client), generated from the published OpenAPI specs (`openapi-typescript` + `openapi-fetch`). Every response Glade acts on is validated with zod. The client adds `TM-On-Behalf-Of` on user routes, maps errors (`type`, `code`, `request_id`), backs off on `429` using `X-RateLimit-Reset`, and re-mints the token on `401`.

### Where the Gateway API is used

| Endpoint | Used for | Status |
|---|---|---|
| `GET /v1/defi/market/prices` | Spot and perp prices for plans, fills and Overnight | live |
| `GET /v1/defi/market/prices/history` | 1m–1d history with `as_of`: close snapshots, calibration, replay, reports | live |
| `GET /v1/defi/market/market-data/perp/history` | Hourly perp funding for replay costs | live |
| `wss /v1/defi/market` | Price ticks for the paper venue and the Limit loop | live |
| `GET /v1/gateway/assets` | Stock and perp catalog, `max_leverage`, hourly `funding_rate` | live |
| `POST /v1/auth/api-key/token` | Organization token from an ES256 challenge, cached, re-minted at 55 min (no refresh token) | live |
| `POST /v1/account/organizations/{org}/users` | One Gateway user per Glade user, each with its own signer key | live |
| `POST /v1/gateway/orders` → `/orders/{id}/execute` | Hedge, buy and sell orders, stamped with the user's P-256 signer | paper |
| `GET /v1/gateway/portfolio`, `/positions`, `/orders/{id}` | Holdings, positions, liquidation price, fills | paper |

"Paper" means the same request and response shapes, served by [`packages/paper`](./packages/paper) instead of True Markets. The worker's executor can't tell the difference. It runs the real flow (create → stamp → execute → poll) with the real error semantics: `201` with an empty `order_id` and `quote.issues`, `409 already_submitted`, `422 quote_stale` with a single recreate, and a crash-safe resume.

### How it is used

1. **Organization token.** [`packages/stamp/src/challenge.ts`](./packages/stamp/src/challenge.ts) signs `"{key_id}.{timestamp}"` with ES256 (raw r‖s, base64url). [`packages/tm-client/src/token.ts`](./packages/tm-client/src/token.ts) caches the token per process, re-mints it at 55 minutes or on `401`, and backs off after a failed mint.
2. **Gateway users.** Onboarding ([`apps/worker/src/onboarding/onboard.ts`](./apps/worker/src/onboarding/onboard.ts)) gives every Glade user a fresh **P-256 signer key**, sealed at rest with AES-256-GCM under `SIGNER_MASTER_KEY` ([`packages/stamp/src/envelope.ts`](./packages/stamp/src/envelope.ts)). Its public key is registered with `POST /organizations/{org}/users`, idempotent on `external_ref_id` and retried on `503`.
3. **Order stamps.** [`packages/stamp/src/payload.ts`](./packages/stamp/src/payload.ts) signs each returned payload exactly as received (UTF-8, trailing newline included) with ECDSA P-256 / SHA-256, in the Turnkey envelope `{publicKey, signature, scheme: "SIGNATURE_SCHEME_TK_API_P256"}`, base64url-encoded. A test checks the envelope against `@turnkey/api-key-stamper`.
4. **Stamp verification.** The paper venue ([`packages/paper/src/venue.ts`](./packages/paper/src/venue.ts), `verifyStamp`) checks every signature against the user's stored signer key, over the exact payload it issued. A wrong key, a changed payload or a missing newline is refused with `401`.

### Measured on live True Markets data

| | Result |
|---|---|
| Limit replay, NVDA, 90 days, 85% target | Lowest value **$840.92** with Limit, against $573.66 unhedged; the target held in **2,175 of 2,176** hourly readings |
| Overnight calibration, 12 NVDA closures | Estimate error **499 bp** RMS, against 846 bp for "open = last close" (41% closer) |
| End-to-end on paper, 2026-11-29 | Buy, hedge, Limit mandate (sign, pause), remove hedge, Overnight plan and sell, each approved with a passkey and filled |

---

## The Background

Tokenized stocks trade around the clock, but the protection around them doesn't:

- **No stop on spot.** True Markets' TP/SL `trigger` is perp-only, so a tokenized stock can't be stopped out directly.
- **The market closes, the risk doesn't.** NYSE is closed for nights, weekends and holidays, but news isn't. A holder has no view of where the stock will open until it does.
- **Automation needs a leash.** A loop that trades for you is only safe if it can do nothing outside what you signed.

**Glade closes these gaps with one hedging engine on True Markets perps.**

1. **Hedge** sizes a short perp against what you hold, shows every cost, and places it only after your passkey signs that exact plan.
2. **Limit** runs a CPPI loop under a signed mandate: it can only open, grow or trim a short, never buy stock or move funds.
3. **Overnight** reads the perp while NYSE is closed, estimates the open with a measured error band, and can hedge you until the bell.

---

## What it does

- **Passkey-approved plans:** each plan's canonical SHA-256 hash is the passkey challenge. The worker re-verifies the assertion and checks each order is exactly one leg of the approved plan.
- **Live sizing:** hedges are sized from live True Markets prices, isolated margin at 2× by default (3× at most), with a liquidation estimate and funding per day.
- **Limit loop:** CPPI with an optional ratchet, a daily trade cap and a cooldown. Pause stops automation at once; resuming needs a fresh signature.
- **Overnight estimate:** implied open = perp mark ÷ (1 + basis at the close), with a ± band calibrated by closure kind; a report after the open compares the estimate with the real open.
- **Buy and sell:** tokenized stocks with paper cash at live prices, each order approved with a passkey.
- **Plain activity log:** every order and engine decision in one timeline, with one sentence when something isn't placed.
- **Crash-safe execution:** every order is an intent with a unique `(intent_id, attempt)` row; anything that may have reached the venue is polled, never repeated.

---

## Use it

### The web app

1. Open **https://glade-app-iota.vercel.app** and choose **Sign in**.
2. Create a passkey with your name. Your paper account starts with **10,000 paper USDC**.
3. **Buy** a stock, then **Hedge** a share of it: review the plan and approve with your passkey.
4. Set a **Limit** target and sign the mandate, or check the **Overnight** estimates while NYSE is closed.
5. Follow every fill in **Activity**.

### Paper scripts against a running worker

```sh
pnpm exec tsx scripts/paper-e2e.ts --name demo-1        # buy, sign a Limit mandate, automatic short, reduce-only close, revoke
pnpm exec tsx scripts/paper-bell-e2e.ts --name demo-1   # hedge until the open, unwind at unwind_at, replay refused
pnpm exec tsx scripts/paper-fund.ts --name demo-1 --usd 10000   # paper deposit
pnpm exec tsx scripts/paper-smoke.ts                    # paper repository check inside a rolled-back transaction
```

The scripts reuse an existing user and never create Gateway users.

---

## Architecture

```mermaid
flowchart TB
    subgraph Browser["Browser"]
        UI["Glade web app<br/>landing · Home · Buy/Sell · Hedge · Limit · Overnight · Activity"]
        PK["Passkey<br/>(WebAuthn)"]
    end

    subgraph Web["apps/web (Vercel)"]
        Plans["Plan builders<br/>lib/server/*.ts"]
        Confirm["Approval check<br/>HMAC-tagged plan, 5-min TTL"]
        SSE["Live updates<br/>/api/stream (SSE)"]
    end

    DB[("Postgres<br/>intents · orders · mandates · decisions")]

    subgraph Worker["apps/worker (Google Cloud)"]
        Policy["Policy<br/>policy/authorize.ts"]
        Exec["Executor<br/>create → stamp → execute → poll"]
        Loops["Limit loop · Overnight · funding · equity"]
        Stream["Market stream<br/>WebSocket + REST fallback"]
    end

    subgraph TM["True Markets (live)"]
        Auth["Token · users"]
        Data["Prices · catalog · WebSocket"]
    end

    Paper["Paper venue<br/>packages/paper (in-process)"]

    UI --> Plans --> UI
    PK --> Confirm --> DB
    DB --> Policy --> Exec --> Paper
    Loops --> DB
    Stream --> Data
    Exec --> Auth
    DB -- "pg_notify" --> SSE --> UI
```

## Order flow

```mermaid
sequenceDiagram
    actor U as You
    participant W as Web app
    participant P as Passkey
    participant D as Postgres
    participant G as Worker (policy + executor)
    participant V as Paper venue

    U->>W: Review a hedge (50% of NVDA)
    W-->>U: Plan: size, margin, liquidation, funding, fees (hash + HMAC tag, 5 min)
    U->>P: Approve
    P-->>W: Assertion over the plan hash
    W->>D: One intent per order leg
    G->>D: Claim the intent
    G->>G: Re-verify the passkey, match the leg to the plan, check every cap
    G->>V: Create order
    V-->>G: Payloads to sign
    G->>G: Stamp with the user's P-256 key
    G->>V: Execute (stamp verified)
    G->>V: Poll until filled
    G->>D: Fill + plain-English decision
    D-->>W: pg_notify
    W-->>U: Filled 1.665 @ $150.25
```

---

## Results

All numbers come from the JSON files in [`docs/evidence`](./docs/evidence), generated from live True Markets production market data.

**Limit replay** ([`replay-NVDA-90d-f0.85.json`](./docs/evidence/replay-NVDA-90d-f0.85.json)): $1,000 of NVDA hedged with the NVDA perp, evaluated hourly over 90 days (2026-08-23 → 2026-11-23, 2,176 hours). Settings: 85% target, multiplier 4, no ratchet, 5% band, 4.5 bp fee.

| | With Limit (85% target) | Unhedged |
|---|---|---|
| Lowest value | **$840.92** | $573.66 |
| Final value | **$883.06** | $755.65 |
| Hours at or above the $850 target | **2,175 of 2,176** | — |
| Hedge trades | 44 ($1.35 in fees, $8.45 net funding received) | — |

Two 30-day runs are also included: the [85% target](./docs/evidence/replay-NVDA-30d-f0.85.json) (low $837.25) and a [90% ratcheting target](./docs/evidence/replay-NVDA-30d-f0.9-ratchet.json) (low $900.41, final $946.05).

**Overnight calibration** ([`bell-calibration-NVDA.json`](./docs/evidence/bell-calibration-NVDA.json)): 12 past NVDA closures. Implied open = perp mark 1 hour before the open ÷ (1 + basis at the close); actual = spot 5 minutes after the open.

| Closure kind | RMS error |
|---|---|
| All (n = 12) | **499.2 bp** (naive "open = last close": 845.8 bp) |
| Overnight (n = 9) | 231.9 bp |
| Weekend (n = 3) | 913.9 bp |

Reproduce with `pnpm replay -- --symbol NVDA --days 90 --floor 0.85 --m 4` and `pnpm exec tsx scripts/bell-calibrate.ts --symbol NVDA --closures 12`.

---

## Safety model

| Action | How it is checked |
|---|---|
| Any production order | Refused before any request in [`money-guard.ts`](./packages/tm-client/src/money-guard.ts), by [`executor/guard.ts`](./apps/worker/src/executor/guard.ts) (paper venue only) and by [`mandate.ts`](./packages/engine/src/mandate.ts) |
| A user's hedge, buy or sell | Passkey assertion over the plan hash, re-verified by the worker; each order must be one unused leg of that plan |
| Limit automation | Signed mandate re-read before create and stamp; only short perp opens, increases and reduce-only buys; never spot, longs or transfers |
| Order size | Capped at 1.05 × holdings × beta and `MAX_ORDER_USD`; reduce-only closes can always shrink an open short |
| Signing | Only the payloads returned for this attempt's order are stamped; nothing else is ever signed |
| Re-runs and crashes | One `(intent_id, attempt)` row per order; a possibly-live order is polled, never re-sent |
| Kill switch | `GLADE_PAUSE_ALL=1` stops new intents |

---

## Where it lives

### Trading and execution

| Capability | Code |
|---|---|
| **Executor**: create → stamp → execute → poll, idempotent, venue-pluggable | [`apps/worker/src/executor/`](./apps/worker/src/executor) |
| **Policy**: passkey or mandate re-check before every stamp | [`apps/worker/src/policy/authorize.ts`](./apps/worker/src/policy/authorize.ts) |
| **Paper venue**: Gateway-shaped orders, margin, funding, stamp verification | [`packages/paper/`](./packages/paper) |
| **True Markets client**: the only code that calls True Markets | [`packages/tm-client/`](./packages/tm-client) |

### Features

| Capability | Code |
|---|---|
| **Hedge** plans and removal | [`apps/web/lib/server/shield.ts`](./apps/web/lib/server/shield.ts) |
| **Limit** loop (CPPI) and mandates | [`apps/worker/src/floor/`](./apps/worker/src/floor) · [`packages/engine/src/cppi.ts`](./packages/engine/src/cppi.ts) |
| **Overnight** snapshots, estimate, unwind and report | [`apps/worker/src/bell/`](./apps/worker/src/bell) · [`apps/worker/src/jobs/bell-unwind.ts`](./apps/worker/src/jobs/bell-unwind.ts) · [`apps/worker/src/bell-report/`](./apps/worker/src/bell-report) |
| **Buy and sell** | [`apps/web/lib/server/buy.ts`](./apps/web/lib/server/buy.ts) · [`apps/web/app/buy/`](./apps/web/app/buy) |
| **NYSE calendar** (sessions, holidays, early closes) | [`packages/calendar/`](./packages/calendar) |

### Keys and approvals

| Capability | Code |
|---|---|
| **ES256 challenge, P-256 payload stamps, key envelope** | [`packages/stamp/`](./packages/stamp) |
| **Passkeys, sessions, plan tags** | [`apps/web/lib/server/webauthn.ts`](./apps/web/lib/server/webauthn.ts) · [`session.ts`](./apps/web/lib/server/session.ts) · [`plans.ts`](./apps/web/lib/server/plans.ts) |

---

## Repository layout

```
apps/web          Next.js 16 app and route handlers: passkeys, plans, approvals, portfolio, live updates
apps/worker       the only signer: executor, policy, Limit loop, Overnight, funding, equity, onboarding
packages/engine   pure functions: instrument mapping, beta, sizing, CPPI, Overnight estimate, mandate check
packages/tm-client  typed True Markets client (OpenAPI, zod, money guard)
packages/stamp    ES256 challenge, P-256 payload stamps, key envelope encryption
packages/paper    paper venue: Gateway-shaped orders, margin, funding, stamp verification
packages/calendar NYSE sessions, holidays and early closes
packages/db       Drizzle schema and migrations
packages/shared   zod env, decimal helpers, canonical plan hash
scripts/          replay, Overnight calibration, asset seeding, paper end-to-end tests
deploy/gcp/       worker VM bootstrap, Secret Manager fetch, systemd unit, deploy script
docs/evidence     replay and calibration outputs (JSON)
```

---

## Development

**Prerequisites:** Node 22+, pnpm 9 and Postgres (Neon or Supabase work). An organization key from the True Markets dashboard enables Gateway users; without one the worker runs on public data.

```sh
pnpm i
cp .env.example .env          # TM_ENV, TM_ORG_KEY_FILE, SIGNER_MASTER_KEY, DATABASE_URL, APP_ORIGIN, WEBAUTHN_RP_ID, SESSION_SECRET
pnpm db:migrate
pnpm seed:assets              # load the True Markets asset registry for TM_ENV
pnpm dev                      # web (localhost:3000) + worker
pnpm test                     # vitest across all packages (unit + fast-check property tests)
pnpm lint && pnpm typecheck

# Worker deploy (Google Cloud)
GCP_PROJECT=<project> GCP_ZONE=<zone> bash deploy/gcp/deploy.sh
```

The org key file lives outside the repository (`secrets/` is git-ignored). The web app deploys to Vercel on every push to `main`.

### Known limits

- **Paper-only execution:** fills are simulated at live True Markets prices, with no order book, slippage or partial fills.
- **Gateway user limit:** a True Markets organization allows 5 Gateway users; beyond that, users get a paper account and are linked when the org allows.
- **Liquidation is not simulated:** the paper venue reports a liquidation price but never force-closes a position.
- **Assumptions:** paper fees (perp 4.5 bp, spot 10 bp) and the perp size step (0.001) are assumptions, not published True Markets figures.

---

## Credits

Built from scratch for the DevSpot **"True Markets: Call for Builders"** hackathon (2026-11-23 → 2026-11-29). Libraries: Next.js, Drizzle ORM, decimal.js, zod, `@simplewebauthn`, `openapi-typescript` / `openapi-fetch`, vitest and fast-check. `@turnkey/api-key-stamper` is used only in a test that checks stamp compatibility. Market data: True Markets production API (public endpoints).

---

## License

Glade is licensed under the **GNU General Public License v3.0** ([`LICENSE`](./LICENSE)).

> **Paper trading:** provided "as is", without warranty of any kind. Glade has not been independently audited, and nothing here is investment advice.

---

<br><br>

<div align="center">

<h3>Built By

[Charles](https://github.com/charlesms1246) x [Immanuel](https://github.com/xavio2495)

</h3>
</div>
