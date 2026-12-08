import { describe, expect, it } from "vitest";
import { isAllowedRoute, safeQuery } from "../lib/allowlist.js";

describe("proxy route allowlist", () => {
  it("allows only the app data routes", () => {
    expect(
      isAllowedRoute(
        "networks/solana/tokens/So11111111111111111111111111111111111111112",
      ),
    ).toBe(true);
    expect(
      isAllowedRoute(
        "networks/solana/tokens/So11111111111111111111111111111111111111112/top_holders",
      ),
    ).toBe(true);
    expect(isAllowedRoute("networks/solana/pools/pool/ohlcv/hour")).toBe(true);
    expect(isAllowedRoute("accounts/secret")).toBe(false);
    expect(isAllowedRoute("simple/price")).toBe(true);
  });

  it("forwards only documented query keys", () => {
    const query = safeQuery(
      new URLSearchParams(
        "ids=tether&vs_currencies=usd,inr&secret=do-not-forward",
      ),
    );
    expect(query).toBe("ids=tether&vs_currencies=usd%2Cinr");
    expect(query).not.toContain("secret");
  });
});
