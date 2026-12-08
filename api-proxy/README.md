# TipCheck CoinGecko Pro proxy

This directory is a separate Vercel project. It contains only serverless functions and never stores a CoinGecko key in source control.

## Vercel setup

1. Create or select a Vercel project whose root directory is `api-proxy`.
2. Add the environment variable `COINGECKO_API_KEY` in Vercel for Preview and Production. Paste the value in the Vercel dashboard or CLI prompt; do not put it in `.env`, Git, or GitHub Actions logs.
3. Deploy with `vercel --prod` from this directory.
4. Set the mobile app's optional public variable to the deployed API prefix, for example:

```text
EXPO_PUBLIC_API_BASE_URL=https://tipcheck-proxy.example.vercel.app/api
```

The mobile app tries this proxy first and falls back to the keyless public GeckoTerminal API when the proxy is unavailable or rate-limited.

## Allowlisted routes

The proxy forwards only GET requests for the app's required routes:

- `networks/solana/tokens/{mint}`
- `networks/solana/tokens/{mint}/info`
- `networks/solana/tokens/{mint}/pools`
- `networks/solana/tokens/{mint}/top_holders`
- `networks/solana/pools/{pool}/ohlcv/hour`
- `networks/solana/pools/{pool}/ohlcv/day`
- `simple/price`

All other paths return JSON `404`. Upstream 429 responses return JSON `429`; upstream failures return JSON `502`. Successful responses are cached in memory for 60 seconds per serverless instance. `/api/health` returns only `{ "ok": true }`.

For token, pool, OHLCV, and top-holder paths, the proxy maps the app-relative route to CoinGecko Pro's documented `/onchain/networks/...` namespace. Simple price remains `/simple/price`. The upstream request uses `https://pro-api.coingecko.com/api/v3` and sends `x-cg-pro-api-key` from `process.env.COINGECKO_API_KEY`. Secrets are never logged or returned.

The route shapes were checked against CoinGecko's [top-holder documentation](https://docs.coingecko.com/reference/top-token-holders-token-address), [pool OHLCV documentation](https://docs.coingecko.com/reference/pool-ohlcv-contract-address), [simple-price documentation](https://docs.coingecko.com/reference/simple-price), and [Pro authentication documentation](https://docs.coingecko.com/reference/authentication).

## Local checks

```bash
npm install
npm run typecheck
npm test
```
