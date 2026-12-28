#!/usr/bin/env bash
# Prompt Submit hook. Appends the owner's prompt to the AI log (one file for every day), with secrets
# redacted BEFORE anything is written. Fails closed: if redaction fails, the
# raw prompt is never written.
#
# Where the prompt comes from:
#   - Kiro IDE 1.x: JSON on STDIN, field "prompt" (USER_PROMPT is empty)
#   - older builds and the tests: the USER_PROMPT environment variable
#
# A one-line trace per run (time, channel, length, outcome; never prompt text)
# goes to .kiro/ai-log-trace.log, which git ignores. It shows whether the hook fired.
#
# Optional overrides (used by the tests):
#   AI_LOG_DIR       directory that holds ai-log.md (default: docs/ai-log)
#   AI_LOG_REDACTOR  command that prints the redacted prompt
#   AI_LOG_TRACE     trace file path
set -u

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DIR/../.." && pwd)"
LOG_DIR="${AI_LOG_DIR:-$ROOT/docs/ai-log}"
REDACTOR="${AI_LOG_REDACTOR:-$DIR/redact.pl}"
TRACE="${AI_LOG_TRACE:-$ROOT/.kiro/ai-log-trace.log}"
HOUSEKEEPING_MARKER='[ai-log-housekeeping]'

trace() { printf '%s channel=%s chars=%s result=%s\n' "$(date '+%F %T')" "$channel" "${#prompt}" "$1" >>"$TRACE" 2>/dev/null; }

prompt="${USER_PROMPT-}"
session=""
channel="env"
note=""

if [ -z "${prompt//[[:space:]]/}" ] && [ ! -t 0 ]; then
  channel="stdin"
  # The trailing "x" keeps any newlines at the end of the prompt; the exit code is kept with it
  payload="$(perl "$DIR/read-hook-payload.pl"; code=$?; printf 'x%s' "$code")"
  code="${payload##*x}"
  payload="${payload%x*}"
  case "$code" in
    0)
      session="${payload%%$'\n'*}"
      prompt="${payload#*$'\n'}"
      ;;
    4)
      prompt=""
      note='[prompt not captured: the hook payload could not be read]'
      ;;
    *)
      prompt=""
      ;;
  esac
  unset payload
fi

# Nothing to log
if [ -z "${prompt//[[:space:]]/}" ] && [ -z "$note" ]; then
  trace "empty"
  exit 0
fi

# Prompts that hooks send to the agent are not the owner's words
case "$prompt" in
  "$HOUSEKEEPING_MARKER"*) trace "skipped-housekeeping"; exit 0 ;;
esac

withheld=0
if [ -n "$note" ]; then
  body="$note"
  withheld=1
else
  # Redact. The redactor reads USER_PROMPT from the environment.
  export USER_PROMPT="$prompt"
  if body="$("$REDACTOR" 2>/dev/null)" && [ -n "$body" ]; then
    :
  else
    body='[prompt withheld: redaction error]'
    withheld=1
  fi
  unset USER_PROMPT
fi

# Use a code fence longer than any run of backticks inside the prompt
fence=""
if [ "$withheld" -eq 0 ]; then
  longest="$(printf '%s' "$body" | awk '{ while (match($0, /`+/)) { if (RLENGTH > m) m = RLENGTH; $0 = substr($0, RSTART + RLENGTH) } } END { print m + 0 }')"
  [ "$longest" -lt 3 ] && longest=2
  fence="$(printf '%*s' "$((longest + 1))" '' | tr ' ' '`')"
fi

day="$(date +%F)"
now="$(date +%H:%M)"
file="$LOG_DIR/ai-log.md"

# Short session id, so entries from different chats can be told apart
tag=""
case "$session" in
  *[!A-Za-z0-9_-]*) session="" ;;
esac
[ -n "$session" ] && tag=" (chat ${session: -8})"

umask 022
mkdir -p "$LOG_DIR" || { trace "error-mkdir"; exit 1; }
if [ ! -s "$file" ]; then
  printf '# AI log\n\nHow the owner and Kiro worked together, as it happened. Every entry starts with its date and time. Entries are only ever appended.\n' >"$file" || { trace "error-write"; exit 1; }
fi

{
  printf '\n## %s %s Prompt%s\n\n' "$day" "$now" "$tag"
  if [ "$withheld" -eq 1 ]; then
    printf '%s\n' "$body"
  else
    printf '%stext\n%s\n%s\n' "$fence" "$body" "$fence"
  fi
} >>"$file" || { trace "error-write"; exit 1; }

if [ "$withheld" -eq 1 ]; then trace "withheld"; else trace "logged"; fi
unset prompt body
exit 0
