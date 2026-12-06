# TipCheck proxy Worker

One Worker, one job: forward the handful of CoinGecko Onchain endpoints TipCheck needs,
with the API key attached server-side, cached for 60 seconds, and with the upstream
endpoint echoed back in a header. The app never sees the key.

```
worker/src/index.ts     entry point (fetch handler)
worker/src/handler.ts   routing, CORS, cache, error mapping
worker/src/routes.ts    the allowlist of CoinGecko paths
```

## Deploy

```bash
cd worker
npm install
npx wrangler login                     # once, on your own machine
npx wrangler secret put COINGECKO_API_KEY
npm run deploy
```

`npm run deploy` prints the URL, `https://tipcheck-api.<subdomain>.workers.dev`. Check it:

```bash
curl -s https://tipcheck-api.<subdomain>.workers.dev/health
curl -s -D- https://tipcheck-api.<subdomain>.workers.dev/v1/token/<mint> -o /dev/null
```

The second call must return 200 with `x-tipcheck-upstream` and `x-tipcheck-fetched-at`
headers. If it returns 401, the CoinGecko key is missing or expired; if 429, the upstream
rate limit is being hit (the Worker caches for 60 seconds, so this should be rare).

## Custom domain

A `workers.dev` URL is fine for a demo and poor for a submission: it is not
memorable, it cannot be moved between accounts, and it looks like a test. Put the Worker
on your own domain.

1. Register a domain (see the root README, "Domain"). Using Cloudflare as the registrar
   puts the domain and the Worker in one dashboard and needs no nameserver change.
2. In the Cloudflare dashboard: **Workers & Pages → tipcheck-api → Settings → Domains &
   Routes → Add → Custom domain**, enter `api.<your-domain>`, and save. Cloudflare
   creates the DNS record and the certificate.
3. Or declare it in `wrangler.jsonc`, which is the version that survives in git:

   ```jsonc
   "routes": [{ "pattern": "api.tipcheck.app", "custom_domain": true }]
   ```

   Then `npm run deploy` again. The zone must already be on the same Cloudflare account,
   otherwise Wrangler fails with "zone not found" — that is a configuration error, not a
   transient one.

Do not use a `*.workers.dev` route alongside a custom domain and do not point the app at
the `workers.dev` URL once the custom domain answers: the app's URL is compiled into the
bundle, so the two must be changed together.

## Local development

```bash
cp .dev.vars.example .dev.vars     # paste the CoinGecko Pro key
npm run dev                        # http://localhost:8787/health
```

`wrangler dev` serves on `127.0.0.1`. An Android emulator reaches the host at
`http://10.0.2.2:8787`, and a physical phone needs your machine's LAN IP and
`wrangler dev --ip 0.0.0.0` — set `EXPO_PUBLIC_API_BASE_URL` accordingly in `mobile/.env`.

## Tests

```bash
npm run typecheck
npm test
```

The tests stub `fetch`, so they cover routing, the allowlist, caching, header echoing and
the error mapping without spending CoinGecko quota. They do not prove a live key works;
that is what the two `curl` calls above are for.
