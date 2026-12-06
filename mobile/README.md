# TipCheck (Android app)

Native Android app built from the official Solana Mobile `expo-kit-minimal` template:
Expo SDK 58, React Native, `@solana/kit`, Mobile Wallet Adapter, and Seeker Connect.
It is a development build — Expo Go cannot run the native wallet modules.

```bash
npm install
cp .env.example .env      # EXPO_PUBLIC_API_BASE_URL = your Worker URL
npm run android           # build + install on a device or emulator
```

## Checks

```bash
npx tsc --noEmit     # types
npm test             # unit + component tests (vitest, vitest-native)
npm run lint:check
npx expo-doctor
npx expo export --platform android
```

`npm run e2e` drives the installed app on an emulator against
[fakewallet](https://github.com/solana-mobile/mobile-wallet-adapter); see
[`e2e/README.md`](e2e/README.md) for setup. It covers connect, signing a message, disconnect, and the wallet's declined/error paths. The check receipt flow signs the exact text and sends it as a devnet Memo.

## Release build

```bash
npm run release:keystore   # once: ~/.tipcheck/tipcheck-release.jks + gitignored .env.release
npm run release:apk        # tsc + tests, prebuild, assembleRelease → artifacts/
```

`plugins/with-release-signing.js` rewrites the Gradle that prebuild generates so a release
build is signed with your key and **fails** when `TIPCHECK_KEYSTORE_*` is missing, rather
than quietly using Android's debug key. `EXPO_PUBLIC_API_BASE_URL` is compiled into the
bundle, so set it in `.env` before building. `.github/workflows/release-apk.yml` does the
same build on a GitHub runner, where the JDK and SDK already exist. The root README has
the full steps and the domain/Worker deployment.

Screenshots: `npm run screenshots` captures the shot list in
[`../docs/screenshots/README.md`](../docs/screenshots/README.md) over adb.

## Layout

```
app/            expo-router screens
components/     app-wide UI and the Seeker Connect provider
constants/      design tokens, app config
features/       wallet, network and token-check logic
e2e/            emulator + fakewallet tests
```

The root [`../README.md`](../README.md) has the product, the CoinGecko endpoints and
the setup for the Worker.
