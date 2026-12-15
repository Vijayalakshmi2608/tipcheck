import { describe, expect, it } from "vitest";
import { isAllowedRoute } from "../lib/allowlist.js";
import {
  HANDLER_PATH,
  HEALTH_HANDLER_PATH,
  handlerForApiPath,
  proxyPathFromApiUrl,
} from "../lib/routing.js";

const mint = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";
const documented = [
  ["/api/health", HEALTH_HANDLER_PATH, undefined],
  [
    `/api/networks/solana/tokens/${mint}`,
    HANDLER_PATH,
    `networks/solana/tokens/${mint}`,
  ],
  [
    `/api/networks/solana/tokens/${mint}/info`,
    HANDLER_PATH,
    `networks/solana/tokens/${mint}/info`,
  ],
  [
    `/api/networks/solana/tokens/${mint}/pools`,
    HANDLER_PATH,
    `networks/solana/tokens/${mint}/pools`,
  ],
  [
    `/api/networks/solana/pools/pool-address/ohlcv/hour`,
    HANDLER_PATH,
    "networks/solana/pools/pool-address/ohlcv/hour",
  ],
  [
    `/api/networks/solana/pools/pool-address/ohlcv/day`,
    HANDLER_PATH,
    "networks/solana/pools/pool-address/ohlcv/day",
  ],
  [
    `/api/networks/solana/tokens/${mint}/top_holders`,
    HANDLER_PATH,
    `networks/solana/tokens/${mint}/top_holders`,
  ],
  ["/api/simple/price", HANDLER_PATH, "simple/price"],
] as const;

describe("Vercel route mapping", () => {
  it.each(documented)(
    "maps %s to the expected function",
    (url, handler, proxyPath) => {
      expect(handlerForApiPath(url)).toBe(handler);
      expect(proxyPathFromApiUrl(url)).toBe(proxyPath);
      if (proxyPath) expect(isAllowedRoute(proxyPath)).toBe(true);
    },
  );

  it("does not route or allow undocumented paths", () => {
    expect(handlerForApiPath("/api/accounts/secret")).toBe(HANDLER_PATH);
    expect(proxyPathFromApiUrl("/api/accounts/secret")).toBe("accounts/secret");
    expect(isAllowedRoute("accounts/secret")).toBe(false);
    expect(handlerForApiPath("/api/")).toBeUndefined();
    expect(handlerForApiPath("/health")).toBeUndefined();
  });
});
