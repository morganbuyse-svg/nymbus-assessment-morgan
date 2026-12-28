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

# TypeScript type declarations are not secrets
printf 'type C = { secret: string; accessToken: string };\nopen(linkToken: string): Promise<{ publicToken: string }>;\n' >"$TMP/types.ts"
if "$SCAN" "$TMP/types.ts" >/dev/null 2>&1; then ok "type declarations pass"; else bad "type declarations pass"; fi
# A real value that only starts with a type word is still caught
lk="string""Hunter2Hunter2"
printf 'password: %s\n' "$lk" >"$TMP/lookalike.md"
if ! "$SCAN" "$TMP/lookalike.md" >/dev/null 2>&1; then ok "value starting with a type word still caught"; else bad "value starting with a type word still caught"; fi
# CSS token names and code that reads them are not secrets
cat >"$TMP/tokens.tsx" <<'EOT'
  { label: "Travel", colorToken: "--brand-sky", iconPath: P.travel },
  const token = categoryToken(category);
  const token = t.match(/\bease-(carry|settle)\b/)?.[0];
  const timeToken = t.match(/^(time-[\w-]+)/)?.[1];
EOT
if "$SCAN" "$TMP/tokens.tsx" >/dev/null 2>&1; then ok "css token names and readers pass"; else bad "css token names and readers pass"; fi
# The token exemptions do not loosen anything else
i=0
tk="to""ken"; Tk="To""ken"
for line in "color${Tk}: \"--$pw\"x" "$tk = \"$pw\"" "$tk = getToken(user)" "$tk = t.match(/abc$pw/)" "api${Tk}: \"--$pw$pw\"x"; do
  i=$((i + 1))
  printf '%s\n' "$line" >"$TMP/tok-leak.ts"
  if ! "$SCAN" "$TMP/tok-leak.ts" >/dev/null 2>&1; then ok "token lookalike $i still caught"; else bad "token lookalike $i still caught"; fi
done
# Code that passes a token along by name is not a value, and fixtures are short
cat >"$TMP/refs.ts" <<'EOT'
  const a = { accessToken: connection.accessToken };
  send({ accessToken: tokenB });
  const secret = secrets.secret;
  const x = { linkToken: _allowed, publicToken: tokens[0] };
  function readTime(token: EndingTimeToken): number {}
  const accessToken = made.find((a) => a);
  const c = { colorToken: tokenName(r.color) };
  const o = { accessToken: "access-1" };
  const token = /^var\((--[a-z-]+)\)$/.exec(v);
EOT
if "$SCAN" "$TMP/refs.ts" >/dev/null 2>&1; then ok "token references pass"; else bad "token references pass"; fi
# Real-looking Plaid keys and tokens are still caught, in every shape the references use
pt="access-""sandbox-0a1b2c3d-4e5f-6789-abcd-ef0123456789"
sec="0123456789abcdef0123456789abcd"
sn="sec""ret"
i=0
for line in "const t = \"$pt\";" "accessTo""ken: \"$pt\"" "plaid_${sn} = \"$sec\"" "${sn}: $sec" "PLAID_${sn}=$sec" "accessTo""ken: ${sn}$sec" "${tk}: \"abc-12-$sec\"" "${tk} = $pt"; do
  i=$((i + 1))
  printf '%s\n' "$line" >"$TMP/plaid-leak.ts"
  out="$("$SCAN" "$TMP/plaid-leak.ts" 2>&1)"
  if [ "$?" -eq 1 ] && ! grep -qF "$sec" <<<"$out"; then ok "plaid key shape $i still caught"; else bad "plaid key shape $i still caught"; fi
done
# Whole repo is clean right now
if "$SCAN" >/dev/null 2>&1; then ok "repo scan clean"; else bad "repo scan clean"; fi

printf '\n%d passed, %d failed\n' "$pass" "$fail"
[ "$fail" -eq 0 ]
