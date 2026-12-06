# TipCheck mobile app

TipCheck is a native Expo React Native Android development build based on Solana Mobile's `expo-kit-minimal` template. It calls CoinGecko's keyless public GeckoTerminal API directly from the phone; no API key, proxy URL, or runtime environment variable is required.

```bash
npm install
npm run android
npx tsc --noEmit
npm run lint:check
npm test
npx expo prebuild -p android --clean --no-install
```

The app uses Solana public endpoints, a 60-second in-memory cache, bounded HTTP 429 retry/backoff, honest Cannot verify states, Seeker Connect/MWA, devnet Memo receipts, Tamil, the local tip log, share card, and widget. See the root README's [How CoinGecko API is used](../README.md#how-coingecko-api-is-used) and [Fake Wallet end-to-end test](../README.md#fake-wallet-end-to-end-test) sections.

The release workflow needs no repository secrets. It generates a masked throwaway RSA-4096 signing key on the runner unless optional stable signing secrets are configured. A throwaway APK is not update-compatible with a later throwaway APK; uninstall the old build before installing the new one.
