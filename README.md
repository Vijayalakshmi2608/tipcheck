# TipCheck

**Check the tip before you trust it.** Paste or share a crypto tip and get a plain-language fact card with the evidence behind every number.

TipCheck is a native Android app built with Expo React Native and TypeScript from the official Solana Mobile `expo-kit-minimal` template. It is Android-native, not a web wrapper, and has no database, accounts, analytics, or API key. This hackathon build was assembled from the December 1 project baseline and keeps the complete wallet, receipt, share-card, Tamil, log, and widget experience.

## Setup

```bash
cd mobile
npm install
npm run android                  # native Android development build, not Expo Go
npx tsc --noEmit
npm run lint:check
npm test
npx expo prebuild -p android --clean --no-install
```

The development build needs an Android device or emulator. The app can check public token data without a wallet; a wallet is needed only for signing and sending the devnet Memo.

## How CoinGecko API is used

The app can use the optional `EXPO_PUBLIC_API_BASE_URL` public configuration to call the separate Vercel project in `api-proxy/` first. That project calls CoinGecko Pro at `https://pro-api.coingecko.com/api/v3` with `x-cg-pro-api-key` from Vercel's encrypted `COINGECKO_API_KEY` environment variable. The key never enters this repository, GitHub Actions variables, mobile source, or the APK. If the proxy is absent, fails, or returns 429, the phone falls back to CoinGecko's keyless [GeckoTerminal Onchain API](https://api.geckoterminal.com/api/v2).

The proxy allowlists only token, token info, pools, OHLCV, top-holder, and simple-price routes, returns JSON for 429/upstream failures, and caches successful responses for 60 seconds per serverless instance. The mobile client shares its request cache across screens, keeps each mint's report fresh for five minutes, and shows a retry countdown when both sources rate-limit. Price data is labelled **Data provided by Coingecko** ([coingecko.com](https://www.coingecko.com/)); token, pool, OHLCV, and holder data is labelled **On-chain data provided by GeckoTerminal** ([geckoterminal.com](https://www.geckoterminal.com/)).

The app uses these public endpoints:

- `/networks/solana/tokens/{mint}` for price, liquidity, volume, and token identity.
- `/networks/solana/tokens/{mint}/info` for GeckoTerminal score, security fields, authorities, and aggregate top-10 holder concentration when supplied.
- `/networks/solana/tokens/{mint}/pools` for the largest-pool change, liquidity, volume, and pool age.
- `/networks/solana/pools/{pool}/ohlcv/day` and `/ohlcv/hour` for seven-day history and claim windows, using the largest pool returned for the token.
- `/networks/solana/tokens/{mint}/top_holders` through the Pro proxy when configured. A successful response supplies holder addresses; without a proxy response, the holder-address check remains **Cannot verify** and the app never guesses.
- The hourly OHLCV series from the largest pool also powers **Hype Replay**. The default window is the last 24 hours (or the claimed window when one is supplied); TipCheck shows a compact chart, peak price, time since peak, current price, and drop from peak. If the series is absent or does not cover the window, it says **Cannot verify**.
- The public CoinGecko simple-price endpoint `https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=usd,inr` supplies a Tether USD/INR bridge for the **Rupee Exit Test**. If that response is unavailable, the screen asks the user for a USD amount instead.
- Rupee Exit uses the documented balanced constant-product approximation `impact = amountUsd / (liquidityUsd / 2 + amountUsd) * 100`. It is labelled **Estimate, not a guarantee** because fees, routing, slippage, and pool imbalance are not modelled. It uses main-pool liquidity and says **Cannot verify** when liquidity is missing or below $50,000; the existing low-liquidity warning remains visible.

The keyless public API does not expose the top-holder address list. TipCheck never guesses those addresses or derives a concentration number from missing data. Aggregate top-10 concentration is used only when `/info` actually returns `holders.distribution_percentage.top_10`; if it is absent, that concentration check is also **Cannot verify**. The Result screen reports whether successful datasets came from the proxy, the public fallback, or both; Settings · About explains the routing without showing credentials. See [`api-proxy/README.md`](api-proxy/README.md) for the separate Vercel deployment steps and route allowlist.

## How Solana Mobile is used

- **Seeker Connect** (`@solana-mobile/seeker-connect-react-native`) is primary on certified Seeker devices.
- **Mobile Wallet Adapter** through `@wallet-ui/react-native-kit` is the fallback on other Android phones.
- The wallet flow uses devnet by default and works without a wallet until the user chooses to sign.
- `Sign a message` proves the wallet answered. `Sign this check` signs one exact receipt string and sends that same text as a Solana devnet Memo.
- Verify checks the local Ed25519 signature and shows the devnet Explorer transaction link. A signature does not judge a token and is never a reason to buy or sell.

## UI states and accessibility

Every network operation has a loading state, a retryable error state, and an honest unavailable state. Invalid mint input is explained before a request starts. HTTP 429 receives the dedicated rate-limit message. Missing public fields render **Cannot verify** and are omitted from calculations rather than guessed. Empty tip-log and empty-warning states are explicit.

Interactive controls have labels, hints, roles, selected/disabled state, and at least 48dp touch targets. Verdicts combine an icon, word, color, and accessible live-region summary. Evidence rows expose their rule, endpoint, value, and fetch time. Text scales with the system font size, wraps instead of clipping, and keeps contrast assertions in `constants/contrast.test.ts`.

## Signed receipts, share card, Tamil, log, and widget

A receipt contains the token address, claim, public CoinGecko measurement, verdict, and fetch time:

```text
TipCheck v1 | mint=<address> | sym=<symbol> | claim=+40.0%/24h | cg=+12.4% | verdict=mismatch | at=<CoinGecko fetch time>
```

The share card includes the verdict, both changes, warnings, fetch time, **Data provided by Coingecko** ([coingecko.com](https://www.coingecko.com/)), **On-chain data provided by GeckoTerminal** ([geckoterminal.com](https://www.geckoterminal.com/)), and **Not financial advice**. Tamil (`தமிழ்`) covers the home screen, verdicts, share card, log, and receipt while the provider attributions remain in English. The device-only tip log stores the verdict, changes, warnings, timestamp, and signed receipt. The Android widget shows the newest saved check with its notices and on-chain attribution.

## Fake Wallet end-to-end test

The Vitest suite mocks the Mobile Wallet Adapter transport. The real-device script exercises the native app and a real test wallet:

```bash
cd mobile
npm run android
# In another shell, download and install fakewallet:
gh release download v2.1.1 -R solana-mobile/mobile-wallet-adapter -p fakewallet-v1-debug.apk
adb install -r fakewallet-v1-debug.apk
npm run e2e
```

Use one Android device, disable other wallets so Android does not show a chooser, and set `ANDROID_SERIAL` when more than one device is connected. The script covers connect, message signing, disconnect, declined authorization, and wallet-side internal failure. It asserts that the app remains unbound, shows an error, and leaks no unhandled rejection.

## Release APK

The `Release APK` workflow runs typecheck and tests, then uses a stable signing identity if all four optional secrets are present. With no repository secrets, it generates a throwaway RSA-4096 JKS on the GitHub runner, uses random masked passwords for that job only, signs `assembleRelease`, uploads the APK and SHA-256 file, and deletes the runner workspace afterward. The keystore is never uploaded or committed.

A throwaway-signed APK is suitable for hackathon judging and download testing, but Android treats each generated key as a different app identity. Users must uninstall the previous throwaway build before installing a newer throwaway-signed APK. A stable update path requires configuring the four optional signing secrets:

- `TIPCHECK_KEYSTORE_BASE64`
- `TIPCHECK_KEYSTORE_PASSWORD`
- `TIPCHECK_KEY_ALIAS`
- `TIPCHECK_KEY_PASSWORD`

`EXPO_PUBLIC_API_BASE_URL` is an optional public GitHub Actions **variable**, not a secret. The build works without it. `COINGECKO_API_KEY` belongs only in the Vercel project's encrypted environment settings.

## Limits

- Android only: Mobile Wallet Adapter and Seeker Connect have no iOS transport.
- Wallet signing and Memo anchoring use devnet.
- The public GeckoTerminal service is beta and rate-limited; client caching and retry do not increase its quota.
- Top-holder addresses cannot be verified through the keyless public API; TipCheck says **Cannot verify** instead of guessing.
- A throwaway release key means a newer APK must be installed after uninstalling the older throwaway build.
- Hype Replay and Rupee Exit are observational estimates only; they never use trading recommendations and do not say safe, scam, buy, or sell.
