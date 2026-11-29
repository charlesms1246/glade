import { describe, expect, it } from "vitest";
import { decisionTitle, orderTitle } from "./activity-title";

describe("orderTitle", () => {
  it("describes a dollar-sized buy", () => {
    expect(orderTitle("spot_buy", "25", "quote", "NVDA")).toBe("Buy $25.00 of NVDA");
  });
  it("describes a share-sized sell", () => {
    expect(orderTitle("spot_sell", "1.5", "base", "NVDA")).toBe("Sell 1.5 NVDA");
  });
  it("describes hedge orders in plain words", () => {
    expect(orderTitle("open", "0.5", "base", "NVDA")).toBe("Hedge 0.5 NVDA");
    expect(orderTitle("close", "0.5", "base", "NVDA")).toBe("Remove the NVDA hedge (0.5)");
  });
});

describe("decisionTitle", () => {
  it("maps known actions and humanises the rest with the current feature names", () => {
    expect(decisionTitle("bell_report")).toBe("Overnight report");
    expect(decisionTitle("floor_raise_hedge")).toBe("Limit raise hedge");
  });
});
