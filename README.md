# TipCheck

**Check the tip before you trust it.** Paste or share a crypto tip, and get a
plain-language fact card with the evidence behind every number.

Native Android app (Expo React Native + TypeScript, Android-only), built from the
official Solana Mobile `expo-kit-minimal` template, plus one Cloudflare Worker that
proxies CoinGecko. No database, no accounts, no analytics on tips.

## Layout

```
mobile/   the Android app (Expo, dev build — not Expo Go)
worker/   the single Cloudflare Worker that talks to CoinGecko
```

## How CoinGecko API is used

The app never holds an API key. It calls one Worker, which allowlists a small set of
CoinGecko Onchain endpoints, forwards the Pro key as a server-side header, caches each
response for 60 seconds, and returns clear JSON errors for rate limits and expired keys.

| App path                        | CoinGecko endpoint                                              |
| ------------------------------- | --------------------------------------------------------------- |
| `GET /v1/token/:mint`           | `/onchain/networks/solana/tokens/{mint}`                         |
| `GET /v1/token/:mint/info`      | `/onchain/networks/solana/tokens/{mint}/info`                    |
| `GET /v1/token/:mint/pools`     | `/onchain/networks/solana/tokens/{mint}/pools`                   |
| `GET /v1/token/:mint/holders`   | `/onchain/networks/solana/tokens/{mint}/top_holders`             |
| `GET /v1/token/:mint/ohlcv`     | `/onchain/networks/solana/tokens/{mint}/ohlcv/{timeframe}`       |
| `GET /v1/pool/:address/ohlcv`   | `/onchain/networks/solana/pools/{address}/ohlcv/{timeframe}`     |
| `GET /v1/pool/:address/trades`  | `/onchain/networks/solana/pools/{address}/trades`                |
| `GET /v1/search?q=`             | `/search`                                                       |

Every response carries `x-tipcheck-upstream` and `x-tipcheck-fetched-at` so a fact
card can show which endpoint produced a number and when. Data is shown with the
attribution "Data by Coingecko API" on every screen, share card and widget that
displays it.

Storage: the app keeps a local tip log (verdict, numbers used, timestamp) on the
device only. Raw CoinGecko responses are not redistributed or persisted beyond what
the card needs, and only USD is requested.

## How Solana Mobile is used

- **Seeker Connect** (`@solana-mobile/seeker-connect-react-native`) is the primary wallet
  control whenever `SeekerConnect.walletAvailability()` reports `certified` on the phone: the
  branded native button connects straight to the device's own wallet and signs without a
  picker.
- **Mobile Wallet Adapter** is the fallback on every other phone, through
  `@wallet-ui/react-native-kit`'s `useMobileWallet()`, which reaches any installed MWA wallet
  via Android's chooser. Both paths expose the same `useWallet()` surface, so screens never
  care which one answered.
- The app is **devnet** by default (`constants/app-config.ts`), and works fully without a
  wallet: connecting is only needed to sign.
- `Sign a message` proves the wallet really answered. It signs a fresh message containing the
  connected address and the time, costs nothing, and is what the Fake Wallet e2e run asserts.
- `Sign this check` signs a **receipt**: one short ASCII memo holding the token address, the claim,
  the change CoinGecko measured, the verdict and the fetch time. Nothing is sent to a chain, so it
  costs nothing.
- Errors are handled by code: a user cancelling is silent, a decline says so, and a missing
  wallet module tells the developer to rebuild the dev client.

## Signed receipts

A signed check is verifiable on-device and its exact receipt text is also anchored in a Solana devnet Memo. Anyone who gets it can inspect the transaction, without TipCheck's server or a database:

```
TipCheck v1 | mint=<address> | sym=<symbol> | claim=+40.0%/24h | cg=+12.4% | verdict=mismatch | at=<CoinGecko fetch time>
```

The wallet address is the Ed25519 public key, and the signature is checked on the device with
`@noble/curves`. The Verify screen reports **The wallet signed this exact text**, **The signature does
not match this text** or **The signature could not be read**, and states plainly what a signature does
not prove: it is not a judgement about the token and never a reason to buy or sell.

## Tip log, share card and Tamil

- Every finished check is saved to a **local tip log** on the phone (verdict, claimed and measured
  change, warning labels, timestamp, and the receipt once signed). Nothing leaves the device and the
  log can be cleared from the app.
- The **share card** shows the verdict, both changes, the warnings, the fetch time, "Data by Coingecko
  API" and "Not financial advice"; sharing it sends that text through Android's share sheet.
- **Tamil** (`தமிழ்`) is selectable on the home screen and covers headings, verdict labels, the share
  card, the log and the receipt screen. The required attribution stays exactly "Data by Coingecko API",
  the English disclaimer stays alongside the Tamil one, and evidence rules stay in English because they
  quote CoinGecko's own field names.

## Home screen widget

The Android widget (Expo SDK 58's `expo-widgets`, `enableAndroid`) shows the newest saved check:
symbol, verdict, the claimed and measured change, the first warning, the fetch time, and both required
notices — "Data by Coingecko API" and "Not financial advice". It renders in its own runtime, so every
value is computed in the app (`features/widget/widget-props.ts`) and pushed with `updateSnapshot` from
the tip log; the widget module is imported lazily so a build without it cannot break saving a check.

## Seeker specifics

- The wallet panel shows a **Seeker phone** badge when `SeekerConnect.walletAvailability()` reports
  `certified`, and marks a connection that the device wallet answered without an app picker.
- Tip log entries saved while connected through Seeker Connect are tagged `◆ Seeker`.
- The **Seeker Genesis Token** is deliberately not checked in the app. Proving device ownership needs
  a server that issues the Sign-in-with-Solana payload and verifies it against mainnet, and this
  project has no database or RPC key; a client-side `hasSGT` flag would be worth nothing.

## Accessibility

- Every verdict carries an icon, a word and a colour, the verdict banner is a polite live region, and
  cards with a summary are announced as one element instead of a pile of fragments.
- All text pairs meet WCAG AA (4.5:1) against the surface they sit on, asserted in
  `constants/contrast.test.ts`, and every control is at least the 48dp Android touch target.
- Text scales with the system font size: nothing caps `allowFontScaling`, rows wrap instead of
  clipping, and buttons and inputs use minimum heights rather than fixed ones.

## Deploying

### 1. The Worker

The key is set on the Worker, never in the app: `COINGECKO_API_KEY` is a Cloudflare secret
and is read only in `worker/src/handler.ts`.

```bash
cd worker
npm install
npx wrangler login                          # once, on your machine
npx wrangler secret put COINGECKO_API_KEY   # paste the CoinGecko Pro key
npm run deploy                              # prints https://tipcheck-api.<sub>.workers.dev
```

Set the secret **before** the first deploy, otherwise the first requests answer 401 until
the secret exists and the isolate restarts. Then prove the deployment with two calls — a
health check and one real endpoint that must echo its upstream path and fetch time:

```bash
curl -s https://tipcheck-api.<sub>.workers.dev/health
curl -sD- -o /dev/null https://tipcheck-api.<sub>.workers.dev/v1/token/So11111111111111111111111111111111111111112
```

`worker/README.md` has the local-dev, custom-domain and troubleshooting detail. The Worker
tests stub `fetch`, so they check routing, caching and error mapping, not your live key.

### 2. A domain, in front of the Worker

`*.workers.dev` works and looks like a test build. A submission should answer on something
memorable, and the app's API URL is compiled into the bundle, so pick it once:

- **Register at Cloudflare Registrar** (at-cost pricing, no upsell, and the domain lands in
the same account as the Worker, so the custom domain needs no nameserver change).
- **Use `.app`** if it is free: it is HSTS-preloaded, so the API is HTTPS-only with no
  extra configuration, which is exactly right for the app's cleartext-free traffic.
- Alternatives that also work: `.dev` (also HSTS), `.xyz` and `.com` (cheap, familiar).
  Avoid `.io` for a hackathon budget.
- If you register elsewhere (EuroDNS, Namecheap, Porkbun…), point the nameservers at
  Cloudflare first, then add the custom domain.

```
api.tipcheck.app   → the Worker (custom domain, automatic certificate)
tipcheck.app       → optional landing page / submission link
```

In the dashboard: **Workers & Pages → tipcheck-api → Settings → Domains & Routes → Add
custom domain**. Or commit it in `worker/wrangler.jsonc`:

```jsonc
"routes": [{ "pattern": "api.tipcheck.app", "custom_domain": true }]
```

and `npm run deploy`. The zone must be on the same Cloudflare account or Wrangler fails
with "zone not found". Do not leave the app pointing at `workers.dev` once the custom
domain answers.

### 3. The app

```bash
cd mobile
npm install
cp .env.example .env             # EXPO_PUBLIC_API_BASE_URL=https://api.tipcheck.app
npm run android                  # development build on a device or emulator
```

`EXPO_PUBLIC_API_BASE_URL` is inlined at build time. Changing the Worker URL means
rebuilding the app, not just restarting Metro.

Tests and checks:

```bash
cd mobile && npx tsc --noEmit && npm test
cd worker && npm run typecheck && npm test
```

## Release build

The release APK is signed with a key you own. Neither the keystore nor its passwords are
in the repository: `android/` is generated by prebuild, and
`mobile/plugins/with-release-signing.js` rewrites the generated `app/build.gradle` so a
release build reads `TIPCHECK_KEYSTORE_*` from the environment and **fails** when they are
missing, instead of silently shipping Android's shared debug key.

```bash
cd mobile
npm run release:keystore     # once: creates ~/.tipcheck/tipcheck-release.jks + .env.release
npm run release:apk          # type-checks, tests, prebuilds, assembleRelease
```

`release:apk` writes `mobile/artifacts/tipcheck-<version>.apk` and prints its size, SHA-256
and signing certificate. It needs a JDK 17 and the Android SDK (`platform-tools`,
`platforms;android-36`, `build-tools;36.0.0`), plus the NDK and CMake that Gradle installs
on first use. Budget **8 GB of RAM**: React Native's release build runs Gradle, a Kotlin
daemon and Metro at once, and a 4 GB machine gets its daemon killed part-way through. The
keystore is the app's identity: back up
`~/.tipcheck/` somewhere private. Lose it and installed builds can never be updated — only
uninstalled and replaced.

On a machine without the SDK (or in CI), use the workflow instead:

```
.github/workflows/release-apk.yml    Actions → Release APK → Run workflow
```

It takes its keystore from `TIPCHECK_KEYSTORE_BASE64` and its API URL from
`EXPO_PUBLIC_API_BASE_URL` (repository secrets), builds on a GitHub runner that already has
the JDK and Android SDK, and attaches the APK to a `v*` tag release. Set those five secrets
first; the workflow fails with a clear message when one is missing.

EAS Build is the other option (`eas build -p android --profile production`, with
`credentials.json` or the interactive keystore flow). It is not configured here because
the project deliberately has no EAS account or project id in the repo.

## Screenshots

`docs/screenshots/` holds the submission captures; `mobile/scripts/screenshots.sh`
(`npm run screenshots`) takes them from a connected phone or emulator with `adb screencap`
and prompts before each one. The shot list, the order and the no-editing rule are in
[`docs/screenshots/README.md`](docs/screenshots/README.md). An emulator needs KVM, so this
cannot run in a headless CI container — the screenshots have to be captured where the app
can actually run.

## Limits

- Android only. Mobile Wallet Adapter and Seeker Connect have no iOS transport.
- Devnet for the wallet flow.
- Built during the CoinGecko x Superteam Long Tail hackathon (December 2026).
