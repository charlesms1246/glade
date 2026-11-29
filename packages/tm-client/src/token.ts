import { buildTokenRequest } from "@glade/stamp";
import type { JsonWebKey } from "node:crypto";
import { z } from "zod";
import { TmApiError } from "./errors";
import { assertNoRealMoney } from "./money-guard";

const REMINT_AFTER_MS = 55 * 60 * 1000;

const tokenResponse = z.object({
  access_token: z.string().min(1),
  token_type: z.string().optional(),
  // Org keys return an RFC3339 timestamp here, not seconds.
  expires_in: z.union([z.string(), z.number()]),
  refresh_token: z.string().optional(),
});

export interface OrgKey {
  key_id: string;
  private_key: JsonWebKey;
}

export interface TokenClaims {
  organizationId: string | undefined;
  role: string | undefined;
}

export interface MintedToken {
  accessToken: string;
  expiresAt: number;
  claims: TokenClaims;
}

export function decodeClaims(jwt: string): TokenClaims {
  const part = jwt.split(".")[1];
  if (!part) throw new Error("malformed JWT");
  const p = JSON.parse(Buffer.from(part, "base64url").toString()) as {
    role?: string;
    tm?: { organization_id?: string };
  };
  return { organizationId: p.tm?.organization_id, role: p.role };
}

export type MintFn = () => Promise<MintedToken>;

/** Mints an org token from the API key. Token minting is limited per IP, so callers must cache. */
export function apiKeyMinter(opts: {
  restBase: string;
  key: OrgKey;
  fetch?: typeof fetch;
  now?: () => number;
  /** Called with the HTTP status of every mint request. */
  onResponse?: (status: number) => void;
}): MintFn {
  const doFetch = opts.fetch ?? fetch;
  const now = opts.now ?? Date.now;
  return async () => {
    const mintedAt = now();
    const body = buildTokenRequest(opts.key.key_id, opts.key.private_key, mintedAt);
    assertNoRealMoney("POST", `${opts.restBase}/v1/auth/api-key/token`);
    const res = await doFetch(`${opts.restBase}/v1/auth/api-key/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    opts.onResponse?.(res.status);
    const json: unknown = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new TmApiError(res.status, json, "POST", "/v1/auth/api-key/token");
    }
    const t = tokenResponse.parse(json);
    const serverExpiry =
      typeof t.expires_in === "string" ? Date.parse(t.expires_in) : mintedAt + t.expires_in * 1000;
    const expiresAt = Math.min(
      Number.isFinite(serverExpiry) ? serverExpiry : Infinity,
      mintedAt + REMINT_AFTER_MS,
    );
    return { accessToken: t.access_token, expiresAt, claims: decodeClaims(t.access_token) };
  };
}

/** After a failed mint, wait this long before minting again; doubles per consecutive failure up to the max. */
export const MINT_FAILURE_COOLDOWN_MS = 5_000;
export const MINT_FAILURE_COOLDOWN_MAX_MS = 5 * 60_000;
/** At most one 401-triggered re-mint per this window, so repeated 401s cannot burn the mint limit (30/min per IP). */
export const REMINT_ON_401_EVERY_MS = 60_000;

/**
 * Caches one token per process; re-mints before expiry or after invalidate(). Concurrent callers share one mint.
 * A failed mint is not retried during a growing cooldown (the last error is rethrown instead).
 */
export class TokenManager {
  private current: MintedToken | undefined;
  private remintedAt = -Infinity;
  private inflight: Promise<MintedToken> | undefined;
  private failures = 0;
  private failedUntil = 0;
  private lastError: unknown;

  constructor(
    private readonly mint: MintFn,
    private readonly now: () => number = Date.now,
  ) {}

  async get(): Promise<MintedToken> {
    if (this.current && this.now() < this.current.expiresAt) return this.current;
    if (!this.inflight) {
      if (this.now() < this.failedUntil) throw this.lastError;
      this.inflight = this.mint()
        .then((t) => {
          this.failures = 0;
          return (this.current = t);
        })
        .catch((e: unknown) => {
          this.failures++;
          this.lastError = e;
          this.failedUntil = this.now() + Math.min(MINT_FAILURE_COOLDOWN_MS * 2 ** (this.failures - 1), MINT_FAILURE_COOLDOWN_MAX_MS);
          throw e;
        })
        .finally(() => (this.inflight = undefined));
    }
    return this.inflight;
  }

  /**
   * Drop the cached token if it is the one that just failed, at most once per REMINT_ON_401_EVERY_MS.
   * Returns true when the next call will use a different token.
   */
  invalidate(accessToken?: string): boolean {
    if (accessToken && this.current && this.current.accessToken !== accessToken) return true;
    if (!this.current) return true;
    if (this.now() - this.remintedAt < REMINT_ON_401_EVERY_MS) return false;
    this.remintedAt = this.now();
    this.current = undefined;
    return true;
  }

  async organizationId(): Promise<string> {
    const id = (await this.get()).claims.organizationId;
    if (!id) throw new Error("token has no tm.organization_id: the API key is not an organization key");
    return id;
  }
}
