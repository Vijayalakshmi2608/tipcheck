#!/usr/bin/env bash
#
# Build a signed release APK for TipCheck.
#
#   ./scripts/build-release.sh
#
# Needs a JDK 17, the Android SDK (platform-tools, platform android-36, build-tools 36),
# and a keystore from ./scripts/generate-keystore.sh (or the TIPCHECK_* variables set).
#
# The API base URL is compiled into the JS bundle: EXPO_PUBLIC_API_BASE_URL must point at
# the deployed Worker for this build to be able to fetch anything. It is read from
# mobile/.env, so `cp .env.example .env` first and set it.
set -euo pipefail

cd "$(dirname "$0")/.."

if [ -f .env.release ]; then
  # shellcheck disable=SC1091
  . ./.env.release
fi

missing=()
for name in TIPCHECK_KEYSTORE_PATH TIPCHECK_KEYSTORE_PASSWORD TIPCHECK_KEY_ALIAS TIPCHECK_KEY_PASSWORD; do
  if [ -z "${!name:-}" ]; then missing+=("$name"); fi
done
if [ ${#missing[@]} -gt 0 ]; then
  echo "Missing signing configuration: ${missing[*]}" >&2
  echo "Run ./scripts/generate-keystore.sh once (it writes mobile/.env.release), then retry." >&2
  exit 1
fi

if [ ! -f "$TIPCHECK_KEYSTORE_PATH" ]; then
  echo "Keystore not found: $TIPCHECK_KEYSTORE_PATH" >&2
  exit 1
fi

if ! grep -q '^EXPO_PUBLIC_API_BASE_URL=https\?://' .env 2>/dev/null; then
  echo "warning: mobile/.env has no EXPO_PUBLIC_API_BASE_URL, so this APK cannot reach the Worker." >&2
fi

VERSION="$(node -p "require('./app.json').expo.version")"

echo "==> Types and tests"
npx tsc --noEmit
npx vitest run

echo "==> Prebuild (regenerates android/ with the release signing config)"
npx expo prebuild -p android --clean --no-install

if ! grep -q 'tipcheckWantsRelease' android/app/build.gradle; then
  echo "Prebuild did not apply plugins/with-release-signing.js; refusing to build a debug-signed release." >&2
  exit 1
fi

echo "==> assembleRelease"
(cd android && ./gradlew assembleRelease)

APK="android/app/build/outputs/apk/release/app-release.apk"
[ -f "$APK" ] || { echo "Gradle finished but $APK is missing." >&2; exit 1; }

mkdir -p artifacts
OUT="artifacts/tipcheck-$VERSION.apk"
cp "$APK" "$OUT"

SIGNER="$(find "${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}/build-tools" -name apksigner 2>/dev/null | sort | tail -1 || true)"
echo
echo "APK:    mobile/$OUT"
echo "Size:   $(du -h "$OUT" | cut -f1)"
echo "SHA256: $(shasum -a 256 "$OUT" | cut -d' ' -f1)"
if [ -n "$SIGNER" ]; then
  echo "Signer:"
  "$SIGNER" verify --print-certs "$OUT" | sed 's/^/  /'
else
  echo "apksigner not found; skipping certificate print."
fi
echo
echo "Install: adb install -r mobile/$OUT"
