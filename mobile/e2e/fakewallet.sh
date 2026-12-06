#!/usr/bin/env bash
#
# L3 end-to-end tests: the real TipCheck app, on a real emulator, driving a real wallet.
#
#   npm run e2e
#
# Upside: connect through Mobile Wallet Adapter, sign a message, disconnect, and the
# wallet-side failure paths. Runs against fakewallet from the mobile-wallet-adapter repo,
# which needs no passcode, no SOL and can be told to fail on demand. See ./README.md.
#
# Three things this script does deliberately, each of which produced confidently wrong
# results when written the obvious way:
#
#   * Foreground checks are scoped to the RESUMED activity. The wallet stays in the task
#     stack after a flow, so grepping all of `dumpsys activity activities` reports it as
#     foreground forever.
#   * Assertions require a TRANSITION, not a state. "the connect button is visible"
#     passes vacuously when the app was already disconnected.
#   * Unhandled-rejection detection compares LogBox ids, because the overlay is sticky.
set -uo pipefail

cd "$(dirname "$0")/.."

ADB="${ADB:-${ANDROID_HOME:-$HOME/Library/Android/sdk}/platform-tools/adb}"
APP="${APP:-$(node -p "require('./app.json').expo.android.package" 2>/dev/null)}"
FW=com.solana.mobilewalletadapter.fakewallet
SNAP="${TMPDIR:-/tmp}/e2e-uisnap.xml"
PASS=0; FAIL=0; FAILED=()

snap() {
  $ADB shell uiautomator dump /sdcard/e2e-ui.xml >/dev/null 2>&1
  $ADB shell cat /sdcard/e2e-ui.xml 2>/dev/null | tr '<' '\n<' > "$SNAP"
}
hasg()      { grep -q -- "$1" "$SNAP"; }
in_wallet() { $ADB shell dumpsys activity activities 2>/dev/null \
                | grep -oE 'topResumedActivity=[^}]*' | grep -q "$FW/"; }
app_front() { $ADB shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 2; }

rn_err()    { grep -oE 'text="[^"]*(Uncaught|Unhandled)[^"]*"' "$SNAP" | head -1; }
rn_err_id() { grep -oE 'Uncaught \(in promise, id: [0-9]+' "$SNAP" | grep -oE '[0-9]+$' | tail -1; }
rn_err_new() { local now; now=$(rn_err_id); [ -n "$now" ] && [ "$now" != "${1:-}" ] && rn_err; }

wait_for() {  # pattern [timeout_s]
  local end=$(( SECONDS + ${2:-20} ))
  while [ "$SECONDS" -lt "$end" ]; do
    snap; hasg "$1" && return 0
    sleep 1
  done
  return 1
}

tap() {  # pattern
  local c x y
  snap
  c=$(grep -- "$1" "$SNAP" | head -1 \
      | sed -n 's/.*bounds="\[\([0-9]*\),\([0-9]*\)\]\[\([0-9]*\),\([0-9]*\)\].*/\1 \2 \3 \4/p')
  [ -z "$c" ] && return 1
  x=$(echo "$c" | awk '{print int(($1+$3)/2)}')
  y=$(echo "$c" | awk '{print int(($2+$4)/2)}')
  $ADB shell input tap "$x" "$y"
}

ok()  { echo "  PASS   $1"; PASS=$((PASS+1)); }
bad() { echo "  FAIL   $1 -- $2"; FAIL=$((FAIL+1)); FAILED+=("$1"); }

# TipCheck's own states. The address is shortened to 4…4 in the panel.
CONNECTED='text="Connected with Mobile Wallet Adapter"'
DISCONNECTED='text="Connect a wallet"'

# Seeker Connect draws its own error card over the app after a failed wallet flow.
sc_card()  { hasg 'content-desc="Solana Mobile"' && hasg 'text="Close"'; }
sc_card_text() {
  local t
  grep -oE 'content-desc="[^"]+"' "$SNAP" | sed 's/content-desc=//' | grep -v '"Close"\|"Solana Mobile"' \
    | while read -r t; do if hasg "text=$t"; then echo "text=$t"; break; fi; done
}
sc_close() { tap 'text="Close"' >/dev/null 2>&1; sleep 2; }

ensure_disconnected() {
  app_front
  for _ in 1 2 3 4 5; do
    snap
    if sc_card;                       then sc_close; continue; fi
    if hasg "$DISCONNECTED" && ! hasg "$CONNECTED"; then return 0; fi
    if in_wallet;                     then tap 'id/btn_decline"' >/dev/null 2>&1; sleep 2; app_front; continue; fi
    if hasg 'text="Disconnect"';      then tap 'text="Disconnect"' >/dev/null 2>&1; sleep 3; app_front; continue; fi
    sleep 2
  done
  snap; hasg "$DISCONNECTED" && ! hasg "$CONNECTED"
}

# Trigger an app action and answer the wallet. Fails when the wallet never appears, so a
# handoff that silently did not happen cannot pass.
drive() {  # <app-button-text> <wallet-fragment-id> <wallet-button-id>
  tap "text=\"$1\"" || { echo "         (app button not found: $1)"; return 1; }
  wait_for "id/$2\"" 25 || { echo "         (wallet never reached fragment: $2)"; return 2; }
  tap "id/$3\"" || { echo "         (wallet button not found: $3)"; return 3; }
  sleep 3; app_front
}

echo "=== preflight ==="
[ -x "$ADB" ] || { echo "adb not found at $ADB -- set ADB or ANDROID_HOME"; exit 1; }
[ -n "$APP" ] || { echo "could not read expo.android.package from app.json -- set APP"; exit 1; }
case "$($ADB devices | sed -n '2p' | wc -l | tr -d ' ')" in 0) echo "no device; run: npm run android"; exit 1;; esac
$ADB shell pm list packages 2>/dev/null | grep -q "$FW"  || { echo "fakewallet not installed -- see e2e/README.md"; exit 1; }
$ADB shell pm list packages 2>/dev/null | grep -q "$APP" || { echo "$APP not installed -- run: npm run android"; exit 1; }
echo "  app:    $APP"
echo "  wallet: $FW"
ensure_disconnected || { echo "FATAL: cannot reach a disconnected baseline; is the dev server running?"; exit 1; }
echo "  baseline: disconnected"

echo
echo "=== flows ==="

if drive 'Connect a wallet' authorize btn_authorize && wait_for "$CONNECTED" 20; then
  ok "connect binds an account"
  snap
  grep -qE 'text="[1-9A-HJ-NP-Za-km-z]{4}…[1-9A-HJ-NP-Za-km-z]{4}"' "$SNAP" \
    && ok "the address is shown in short form" || bad "the address is shown in short form" "no address rendered"
else
  bad "connect binds an account" "flow failed"
fi

snap
if hasg 'text="Sign a message"'; then
  if drive 'Sign a message' sign_payloads btn_authorize && wait_for 'Wallet check passed' 20; then
    ok "sign a message proves the wallet answered"
  else
    bad "sign a message" "no success shown in the UI"
  fi
else
  bad "sign a message" "precondition: the sign button is not on screen"
fi

snap
if hasg 'text="Disconnect"'; then
  tap 'text="Disconnect"'
  if wait_for "$DISCONNECTED" 15 && snap && ! hasg "$CONNECTED"; then
    ok "disconnect clears the account"
  else
    bad "disconnect clears the account" "an account is still bound"
  fi
else
  bad "disconnect clears the account" "precondition: not connected"
fi

echo
echo "=== wallet-side failures ==="

# A declined authorization must leave the app unbound, tell the user, and leak nothing.
for spec in "declined authorization:btn_decline" "wallet internal error:btn_simulate_internal_error"; do
  label="${spec%%:*}"; btn="${spec##*:}"
  if ! ensure_disconnected; then bad "$label" "could not reach a disconnected baseline"; continue; fi
  snap; base=$(rn_err_id)
  if ! drive 'Connect a wallet' authorize "$btn"; then bad "$label" "flow did not execute"; continue; fi
  snap
  shown=""
  if sc_card; then shown=$(sc_card_text); sc_close; snap; fi
  if hasg "$CONNECTED"; then bad "$label" "an account was bound despite $btn"; continue; fi
  if ! hasg "$DISCONNECTED"; then bad "$label" "app left in an unknown state"; continue; fi
  e=$(rn_err_new "$base")
  [ -z "$shown" ] && shown=$(grep -oE 'text="[^"]*[Ff]ailed[^"]*"' "$SNAP" | head -1)
  if   [ -n "$e" ];      then bad "$label" "unhandled rejection leaked: $e"
  elif [ -z "$shown" ];  then bad "$label" "the failure was swallowed, nothing shown to the user"
  else ok "$label ($shown)"; fi
done

echo
echo "=== $PASS passed, $FAIL failed ==="
for n in ${FAILED+"${FAILED[@]}"}; do echo "  failed: $n"; done
[ "$FAIL" -eq 0 ]
