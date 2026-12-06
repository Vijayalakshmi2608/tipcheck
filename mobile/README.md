# TipCheck mobile app

This is a native Expo React Native Android development build based on Solana Mobile's `expo-kit-minimal` template. It calls CoinGecko's public GeckoTerminal API directly from the phone; no API key, proxy URL, or runtime environment variable is required.

```bash
npm install
npm run android
```

The client uses the fixed public base URL `https://api.geckoterminal.com/api/v2`, network `solana`, a 60-second in-memory cache, and bounded HTTP 429 retry/backoff. See the root README's [How CoinGecko API is used](../README.md#how-coingecko-api-is-used) section for endpoint and availability details.

Validation:

```bash
npx tsc --noEmit
npm run lint:check
npm test
npx expo prebuild -p android
```

For a signed release, run `npm run release:keystore` once and then `npm run release:apk`. The release workflow supplies only signing secrets. No CoinGecko secret belongs in the app or repository.
