#!/usr/bin/env bash
#
# Create the TipCheck upload keystore, once. Never commit it.
#
#   ./scripts/generate-keystore.sh
#
# Writes:
#   ~/.tipcheck/tipcheck-release.jks        the keystore (back it up; losing it means you
#                                           can never update an installed TipCheck again)
#   ~/.tipcheck/tipcheck-release.properties the same values, for safekeeping
#   mobile/.env.release                     gitignored, sourced by build-release.sh
#
# TipCheck is installable outside Play, so this is Android's normal upload key, not a
# Play App Signing enrolment. If you later publish to Play, either enrol this key or let
# Play generate one and rebuild — the certificate must match every future release.
set -euo pipefail

cd "$(dirname "$0")/.."

KEYSTORE="${TIPCHECK_KEYSTORE_PATH:-$HOME/.tipcheck/tipcheck-release.jks}"
ENVFILE=".env.release"
ALIAS="tipcheck"
VALIDITY_DAYS=10000

command -v keytool >/dev/null 2>&1 || {
  echo "keytool not found. Install a JDK 17 (e.g. 'sudo apt install openjdk-17-jdk-headless') and retry." >&2
  exit 1
}

if [ -e "$KEYSTORE" ]; then
  echo "Refusing to overwrite the existing keystore: $KEYSTORE" >&2
  echo "Delete it yourself if you really mean to start over; every installed build will have to be uninstalled first." >&2
  exit 1
fi

if [ -e "$ENVFILE" ]; then
  echo "Refusing to overwrite $ENVFILE (it already holds a keystore location and passwords)." >&2
  exit 1
fi

# openssl is present on macOS and every Linux CI image; fall back to keytool-grade entropy.
rand() { openssl rand -base64 24 2>/dev/null | tr -d '/+=' | cut -c1-24 || head -c 48 /dev/urandom | base64 | tr -d '/+=' | cut -c1-24; }
PASS="$(rand)"
KEYPASS="$PASS"

mkdir -p "$(dirname "$KEYSTORE")"
chmod 700 "$(dirname "$KEYSTORE")"

keytool -genkeypair \
  -v \
  -keystore "$KEYSTORE" \
  -alias "$ALIAS" \
  -keyalg RSA \
  -keysize 4096 \
  -validity "$VALIDITY_DAYS" \
  -storepass "$PASS" \
  -keypass "$KEYPASS" \
  -dname "CN=TipCheck, OU=Android, O=TipCheck, L=Chennai, ST=Tamil Nadu, C=IN" \
  >/dev/null

chmod 600 "$KEYSTORE"

cat > "$ENVFILE" <<EOF
# TipCheck release signing. Gitignored. Sourced by scripts/build-release.sh.
# Keystore and passwords live outside the repository.
export TIPCHECK_KEYSTORE_PATH="$KEYSTORE"
export TIPCHECK_KEYSTORE_PASSWORD="$PASS"
export TIPCHECK_KEY_ALIAS="$ALIAS"
export TIPCHECK_KEY_PASSWORD="$KEYPASS"
EOF
chmod 600 "$ENVFILE"

cat > "$(dirname "$KEYSTORE")/tipcheck-release.properties" <<EOF
# Backup copy of the TipCheck signing values. Keep this file somewhere safe and private.
storeFile=$KEYSTORE
storePassword=$PASS
keyAlias=$ALIAS
keyPassword=$KEYPASS
EOF
chmod 600 "$(dirname "$KEYSTORE")/tipcheck-release.properties"

echo "Keystore:  $KEYSTORE"
echo "Env file:  mobile/$ENVFILE (gitignored)"
echo
echo "Certificate SHA-256 (needed if you publish to Play or use App Links):"
keytool -list -v -keystore "$KEYSTORE" -alias "$ALIAS" -storepass "$PASS" \
  | grep -E 'SHA256:|Valid from:' | sed 's/^[[:space:]]*/  /'
echo
echo "Back up $KEYSTORE and $(dirname "$KEYSTORE")/tipcheck-release.properties now."
echo "Then build: ./scripts/build-release.sh"
