import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./db", () => ({ db: () => null, tmEnv: () => "prod" }));
const { whyNotPlaced } = await import("./activity");

describe("whyNotPlaced", () => {
  it("turns worker reasons into one plain sentence", () => {
    expect(whyNotPlaced('Blocked by policy: passkey approval did not verify: SimpleWebAuthnError: Unexpected response origin')).toBe(
      "Your passkey approval couldn't be checked, so nothing was placed.",
    );
    expect(whyNotPlaced("insufficient_balance")).toBe("Not enough paper cash or shares for this order.");
    expect(whyNotPlaced("something new")).toBe("This order wasn't placed. Nothing changed in your account.");
  });
});
