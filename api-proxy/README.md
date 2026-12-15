# TipCheck CoinGecko Pro proxy

This directory is a separate Vercel project. It contains only serverless functions and never stores a CoinGecko key in source control.

## Vercel setup

1. Create or select a Vercel project whose **Root Directory** is `api-proxy`.
2. Set `COINGECKO_API_KEY` in Vercel for Preview and Production. Enter it in the Vercel dashboard or CLI prompt; do not put it in `.env`, Git, GitHub Actions, or logs.
3. Use the Node.js 24 runtime in the Vercel project settings.
4. Deploy the `api-proxy` directory with Vercel. This project uses serverless functions and does not need a build command.
5. In the mobile app, `EXPO_PUBLIC_API_BASE_URL` may be either the host or the host plus `/api`; both are normalized to the same value:

```text
EXPO_PUBLIC_API_BASE_URL=https://tipcheck-api-proxy-ds1i.vercel.app
```

or:

```text
EXPO_PUBLIC_API_BASE_URL=https://tipcheck-api-proxy-ds1i.vercel.app/api
```

The app normalizes the first form to `https://tipcheck-api-proxy-ds1i.vercel.app/api`, then appends the same relative paths listed below. It tries the proxy first and falls back to the keyless public GeckoTerminal API when the proxy fails or is rate-limited.

## Exact public URLs

Replace `{mint}` with a Solana mint and `{pool}` with a GeckoTerminal pool address.

```text
GET https://tipcheck-api-proxy-ds1i.vercel.app/api/health
GET https://tipcheck-api-proxy-ds1i.vercel.app/api/networks/solana/tokens/{mint}
GET https://tipcheck-api-proxy-ds1i.vercel.app/api/networks/solana/tokens/{mint}/info
GET https://tipcheck-api-proxy-ds1i.vercel.app/api/networks/solana/tokens/{mint}/pools
GET https://tipcheck-api-proxy-ds1i.vercel.app/api/networks/solana/tokens/{mint}/top_holders
GET https://tipcheck-api-proxy-ds1i.vercel.app/api/networks/solana/pools/{pool}/ohlcv/hour?limit=1000
GET https://tipcheck-api-proxy-ds1i.vercel.app/api/networks/solana/pools/{pool}/ohlcv/day?limit=1000
GET https://tipcheck-api-proxy-ds1i.vercel.app/api/simple/price?ids=tether&vs_currencies=usd,inr
```

For example, the BONK holder URL is:

```text
https://tipcheck-api-proxy-ds1i.vercel.app/api/networks/solana/tokens/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263/top_holders
```

`/api/health` is served by `api/health.ts`. Every other `/api/...` URL is explicitly rewritten by `vercel.json` to `api/route.ts`, which delegates to the documented handler. The older `api/[...path].ts` file remains as a direct compatibility route, but deployment no longer relies on it alone.

## Allowlisted routes and upstream mapping

The proxy forwards only GET requests for these app-relative routes:

- `networks/solana/tokens/{mint}`
- `networks/solana/tokens/{mint}/info`
- `networks/solana/tokens/{mint}/pools`
- `networks/solana/tokens/{mint}/top_holders`
- `networks/solana/pools/{pool}/ohlcv/hour`
- `networks/solana/pools/{pool}/ohlcv/day`
- `simple/price`

Token, pool, OHLCV, and top-holder routes map to CoinGecko Pro's `/api/v3/onchain/...` namespace. Simple price maps to `/api/v3/simple/price`. The upstream request uses `x-cg-pro-api-key` from `process.env.COINGECKO_API_KEY`. Secrets are never logged or returned.

All other paths return JSON `404`. Upstream 429 responses return JSON `429`; upstream failures return JSON `502`. Successful responses are cached in memory for 60 seconds per serverless instance.

## Vercel checks after deployment

Check these in order:

```bash
curl -i https://tipcheck-api-proxy-ds1i.vercel.app/api/health
curl -i "https://tipcheck-api-proxy-ds1i.vercel.app/api/networks/solana/tokens/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263/top_holders"
curl -i https://tipcheck-api-proxy-ds1i.vercel.app/api/accounts/secret
```

Expected results are HTTP 200 JSON `{ "ok": true }` for health, a proxy response or a JSON upstream error for the holder route, and JSON HTTP 404 with `route_not_allowed` for the undocumented route. A platform `text/plain` `x-vercel-error: NOT_FOUND` means the rewrite/function was not deployed from the `api-proxy` root directory.

In the Vercel dashboard, verify the project root is exactly `api-proxy`, the deployment includes `api/route.ts`, `api/health.ts`, `lib/allowlist.ts`, and `lib/routing.ts`, and `COINGECKO_API_KEY` is configured for the environment being tested. Do not paste the key into this README or any command output.

## Local checks

```bash
npm install
npm run typecheck
npm test
```
