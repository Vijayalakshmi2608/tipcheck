#!/usr/bin/env bash
#
# Capture the submission screenshots from a connected device or emulator.
#
#   ./scripts/screenshots.sh            # all shots, pausing for you to drive the app
#   ./scripts/screenshots.sh home       # just one screen
#
# There is no emulator image in a headless cloud VM, so this has to run on a machine with
# a device attached (or `emulator -avd ...` running). Each shot is a plain `adb screencap`
# of whatever is on screen, so nothing here is a mock-up: what you capture is the app.
#
# Shots are written to ../docs/screenshots/NN-name.png, the order used in the README and
# the hackathon submission. Pass a shot name to capture one at a time after navigating
# there yourself; without arguments it prompts before each shot.
set -euo pipefail

cd "$(dirname "$0")"
OUT="../docs/screenshots"
ADB="${ADB:-${ANDROID_HOME:-$HOME/Android/Sdk}/platform-tools/adb}"
APP="${APP:-$(node -p "require('./app.json').expo.android.package" 2>/dev/null)}"

[ -x "$ADB" ] || { echo "adb not found at $ADB -- set ADB or ANDROID_HOME" >&2; exit 1; }
[ "$("$ADB" devices | sed -n '2p' | wc -l | tr -d ' ')" != "0" ] || { echo "no device attached" >&2; exit 1; }

mkdir -p "$OUT"

# name | what has to be on screen
SHOTS=(
  "01-home|The home screen with the paste box, the wallet panel and the language toggle"
  "02-confirm|A pasted tip read on device: mint, claimed change, window, Confirm"
  "03-result-match|A verdict banner, both percentage changes and the warnings"
  "04-evidence|The Evidence screen: one row per number, with endpoint, value and timestamp"
  "05-verify|Verify: a receipt pasted and checked, showing that the wallet signed this text"
  "06-log|The tip log with two or three saved checks"
  "07-tamil|The home or result screen in Tamil, attribution still visible"
  "08-widget|The Android home screen with the TipCheck widget placed"
)

capture() {  # file path, device path
  "$ADB" exec-out screencap -p > "$1"
  [ -s "$1" ] || { echo "empty screencap: $1" >&2; return 1; }
  echo "  wrote $1"
}

if [ $# -gt 0 ]; then
  for want in "$@"; do
    for spec in "${SHOTS[@]}"; do
      name="${spec%%|*}"
      case "$name" in *"$want"*) ;; *) continue ;; esac
      capture "$OUT/$name.png" || exit 1
    done
  done
  exit 0
fi

for spec in "${SHOTS[@]}"; do
  name="${spec%%|*}"
  what="${spec#*|}"
  echo
  echo "$name"
  echo "  $what"
  read -r -p "  press Enter to capture (s to skip, q to stop) " answer
  case "${answer:-}" in
    q) break ;;
    s) continue ;;
    *) capture "$OUT/$name.png" ;;
  esac
done

echo
echo "Screenshots in docs/screenshots/. Crop the status bar if you like, but do not edit the numbers."
