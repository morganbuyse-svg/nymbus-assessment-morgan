#!/usr/bin/env bash
# Tests for scan-secrets.sh. Run: .kiro/scripts/test-scan-secrets.sh
# Fake secrets are assembled at runtime so this file holds no secret-shaped text.
set -u

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCAN="$DIR/scan-secrets.sh"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

pass=0; fail=0
ok()  { pass=$((pass + 1)); printf 'ok   %s\n' "$1"; }
bad() { fail=$((fail + 1)); printf 'FAIL %s\n' "$1"; }

sk="sk""-0123456789abcdefghijklmnop"
pw="hunter2hunter2"

# Clean file passes
printf 'Just notes. Tokens: colors and sizes. [REDACTED: secret]\n' >"$TMP/clean.md"
if "$SCAN" "$TMP/clean.md" >/dev/null 2>&1; then ok "clean file passes"; else bad "clean file passes"; fi

# Planted secrets are caught, and the match is never printed
printf 'key %s here\n' "$sk" >"$TMP/leak1.md"
out="$("$SCAN" "$TMP/leak1.md" 2>&1)"; code=$?
if [ "$code" -eq 1 ] && ! grep -qF "$sk" <<<"$out" && grep -q 'POSSIBLE SECRET' <<<"$out"; then ok "catches sk- key, does not print it"; else bad "catches sk- key, does not print it"; fi

printf 'password=%s\n' "$pw" >"$TMP/leak2.md"
out="$("$SCAN" "$TMP/leak2.md" 2>&1)"; code=$?
if [ "$code" -eq 1 ] && ! grep -qF "$pw" <<<"$out"; then ok "catches password value, does not print it"; else bad "catches password value, does not print it"; fi

# A redacted value passes
printf 'password=[REDACTED: secret]\n' >"$TMP/redacted.md"
if "$SCAN" "$TMP/redacted.md" >/dev/null 2>&1; then ok "redacted value passes"; else bad "redacted value passes"; fi

# Whole repo is clean right now
if "$SCAN" >/dev/null 2>&1; then ok "repo scan clean"; else bad "repo scan clean"; fi

printf '\n%d passed, %d failed\n' "$pass" "$fail"
[ "$fail" -eq 0 ]
