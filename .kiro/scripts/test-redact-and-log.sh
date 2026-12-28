#!/usr/bin/env bash
# Tests for redact-and-log.sh. Run: .kiro/scripts/test-redact-and-log.sh
#
# Fake secrets are assembled from fragments at runtime, so this file never
# contains a secret-shaped string (keeps scanners and GitHub push protection quiet).
set -u

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPT="$DIR/redact-and-log.sh"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
export AI_LOG_DIR="$TMP/log"
export AI_LOG_TRACE="$TMP/trace.log"
export AI_LOG_STDIN_TIMEOUT=3
LOG="$AI_LOG_DIR/ai-log.md"

pass=0
fail=0
ok()  { pass=$((pass + 1)); printf 'ok   %s\n' "$1"; }
bad() { fail=$((fail + 1)); printf 'FAIL %s\n' "$1"; }
reset() { rm -rf "$AI_LOG_DIR"; unset AI_LOG_REDACTOR; }
run() { USER_PROMPT="$1" "$SCRIPT" </dev/null; }
# Kiro IDE 1.x style: JSON on stdin, USER_PROMPT empty
run_stdin() { printf '%s' "$1" | USER_PROMPT="" "$SCRIPT"; }
json() { perl -MJSON::PP -e 'print JSON::PP->new->utf8(0)->canonical->encode({hook_event_name=>"UserPromptSubmit", session_id=>"sess_abcdef12-3456-7890-abcd-12345f689216", cwd=>"/x", prompt=>$ARGV[0]})' -- "$1"; }
has() { grep -qF -- "$1" "$LOG" 2>/dev/null; }

# Fake secrets, built from pieces
aws="AKIA""0123456789ABCDEF"
gh="ghp""_0123456789abcdefghijklmnopqrstuvwxyz"
sk="sk""-0123456789abcdefghijklmnop"
jwt="eyJ""hbGciOiJIUzI1NiJ9.eyJ""zdWIiOiIxMjM0NTY3ODkw.abcdefghij1234567890"
plaid="access""-sandbox-0a1b2c3d-4e5f-6789-abcd-ef0123456789"
bearer="0123456789abcdefghijklmnopqrstuv"
pw="hunter2hunter2"
pem_begin="-----BEGIN ""PRIVATE KEY-----"
pem_end="-----END ""PRIVATE KEY-----"

# 1. A clean prompt is kept exactly
reset
p='Please add a "budget" page, $(whoami) `ls` it'"'"'s fine & more'
run "$p"
if has "$p" && has '# AI log' && ! has 'REDACTED'; then ok "clean prompt kept verbatim"; else bad "clean prompt kept verbatim"; fi

# 2. One secret per shape is redacted, text around it is kept
for pair in "aws:$aws" "github:$gh" "sk:$sk" "jwt:$jwt" "plaid:$plaid"; do
  name="${pair%%:*}"; secret="${pair#*:}"
  reset
  run "before $secret after"
  if has "before [REDACTED: secret] after" && ! has "$secret"; then ok "redacts $name"; else bad "redacts $name"; fi
done

reset
run "Authorization: Bearer $bearer"
if has "Bearer [REDACTED: secret]" && ! has "$bearer"; then ok "redacts bearer token"; else bad "redacts bearer token"; fi

reset
run "set password=$pw and PLAID_SECRET: \"$pw\" then token = '$pw'"
if ! has "$pw" && has "password=[REDACTED: secret]"; then ok "redacts name=value pairs"; else bad "redacts name=value pairs"; fi

reset
run "connect to postgres://admin:$pw@db.example.com/app"
if ! has "$pw" && has "postgres://admin:[REDACTED: secret]@db.example.com/app"; then ok "redacts URL credentials"; else bad "redacts URL credentials"; fi

# 3. Several secrets in one prompt
reset
run "keys: $aws and $gh and $sk"
if ! has "$aws" && ! has "$gh" && ! has "$sk"; then ok "redacts several secrets"; else bad "redacts several secrets"; fi

# 4. Multiline prompt and private key block
reset
run "line one
$pem_begin
MIIEvQIBADANBgkqhkiG9w0BAQEFAASC
$pem_end
line last"
if has "line one" && has "line last" && has "[REDACTED: secret]" && ! has "MIIEvQIBADAN"; then ok "multiline and private key block"; else bad "multiline and private key block"; fi

# 5. Cut-off private key (no END line) is still removed
reset
run "oops $pem_begin
MIIEvQIBADANBgkqhkiG9w0BAQEFAASC"
if ! has "MIIEvQIBADAN"; then ok "cut-off private key removed"; else bad "cut-off private key removed"; fi

# 6. Backticks in the prompt do not break the fence
reset
run 'use ```js
code
``` here'
if grep -q '^````text$' "$LOG"; then ok "fence is longer than prompt backticks"; else bad "fence is longer than prompt backticks"; fi

# 7. Empty and whitespace-only prompts write nothing
reset
run ""
run "   "
if [ ! -e "$LOG" ]; then ok "empty prompt writes nothing"; else bad "empty prompt writes nothing"; fi

# 8. Housekeeping prompts are skipped
reset
run "[ai-log-housekeeping] write the turn entry"
if [ ! -e "$LOG" ]; then ok "housekeeping prompt skipped"; else bad "housekeeping prompt skipped"; fi

# 9. Redactor failure: fail closed, raw prompt never written
reset
export AI_LOG_REDACTOR=false
run "my secret $sk"
if has "[prompt withheld: redaction error]" && ! has "$sk" && ! has "my secret"; then ok "fails closed on redactor error"; else bad "fails closed on redactor error"; fi

# 10. Entries append to the one log file, each headed with its date and time
reset
run "first"
run "second"
if [ "$(grep -c '^## ' "$LOG")" -eq 2 ] && [ "$(grep -c '^# AI log$' "$LOG")" -eq 1 ] && [ "$(grep -c '^## [0-9]\{4\}-[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9] Prompt$' "$LOG")" -eq 2 ]; then ok "appends to one log file with dated headings"; else bad "appends to one log file with dated headings"; fi
# 10b. A later day goes into the same file, not a new one
reset
run "today"
sed -i.bak 's/^## \([0-9-]*\) /## 2020-01-01 /' "$LOG" && rm -f "$LOG.bak"
run "tomorrow"
if [ "$(ls "$AI_LOG_DIR" | wc -l | tr -d ' ')" -eq 1 ] && [ "$(grep -c '^## ' "$LOG")" -eq 2 ]; then ok "every day goes into the same file"; else bad "every day goes into the same file"; fi

# 11. Stdin JSON payload (the IDE 1.x channel) is logged verbatim with chat id
reset
p='Fix the "gauge", it'"'"'s off by $(1) & `two`
second line'
run_stdin "$(json "$p")"
if has "$p" && grep -q '^## [0-9]\{4\}-[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9] Prompt (chat 5f689216)$' "$LOG"; then ok "stdin JSON prompt logged verbatim with chat id"; else bad "stdin JSON prompt logged verbatim with chat id"; fi

# 12. Secrets arriving on stdin are redacted
reset
run_stdin "$(json "use $sk now")"
if has "use [REDACTED: secret] now" && ! has "$sk"; then ok "stdin secret redacted"; else bad "stdin secret redacted"; fi

# 13. Housekeeping prompt on stdin is skipped
reset
run_stdin "$(json "[ai-log-housekeeping] append a turn entry")"
if [ ! -e "$LOG" ]; then ok "stdin housekeeping skipped"; else bad "stdin housekeeping skipped"; fi

# 14. Unreadable stdin payload: noted, raw text never written
reset
run_stdin "not json $sk"
if has "[prompt not captured: the hook payload could not be read]" && ! has "$sk"; then ok "unreadable payload noted, raw never written"; else bad "unreadable payload noted, raw never written"; fi

# 15. Empty stdin writes nothing
reset
printf '' | USER_PROMPT="" "$SCRIPT"
if [ ! -e "$LOG" ]; then ok "empty stdin writes nothing"; else bad "empty stdin writes nothing"; fi

# 16. Trace records the run without prompt text
reset; rm -f "$AI_LOG_TRACE"
run_stdin "$(json "trace check $pw")"
if grep -q 'channel=stdin .* result=logged' "$AI_LOG_TRACE" && ! grep -qF "$pw" "$AI_LOG_TRACE" && ! grep -q 'trace check' "$AI_LOG_TRACE"; then ok "trace has no prompt text"; else bad "trace has no prompt text"; fi

printf '\n%d passed, %d failed\n' "$pass" "$fail"
[ "$fail" -eq 0 ]
