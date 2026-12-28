#!/usr/bin/env bash
# Scans files git would include (tracked, plus untracked that are not ignored)
# for secret-shaped text. Run before every commit.
#
# It reports file, line and pattern name only. It never prints the match.
# Exit code: 0 clean, 1 possible secret found, 2 could not run.
#
# Usage: .kiro/scripts/scan-secrets.sh [path ...]   (default: whole repo)
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT" || exit 2
command -v perl >/dev/null || { echo "perl is required" >&2; exit 2; }
command -v git >/dev/null || { echo "git is required" >&2; exit 2; }

if [ "$#" -gt 0 ]; then
  files=("$@")
else
  files=()
  while IFS= read -r f; do files+=("$f"); done < <(git ls-files -co --exclude-standard)
fi

[ "${#files[@]}" -gt 0 ] || { echo "No files to scan."; exit 0; }

found=0
for f in "${files[@]}"; do
  [ -f "$f" ] || continue
  # Skip binary files (pictures and similar)
  if ! grep -qI . "$f" 2>/dev/null; then
    [ -s "$f" ] && continue
  fi
  out="$(perl -e '
    my @rules = (
      ["private key block",    qr/-----BEGIN [A-Z ]*PRIVATE KEY-----/],
      ["AWS access key id",    qr/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
      ["GitHub token",         qr/\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}/],
      ["sk- style API key",    qr/\bsk-[A-Za-z0-9_-]{16,}/],
      ["Slack token",          qr/\bxox[abprs]-[A-Za-z0-9-]{10,}/],
      ["Google API key",       qr/\bAIza[0-9A-Za-z_-]{30,}/],
      ["JWT",                  qr/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
      ["Plaid token",          qr/\b(?:access|public|link|processor)-(?:sandbox|development|production)-[A-Za-z0-9-]{8,}/i],
      ["Bearer token",         qr/\bBearer\s+[A-Za-z0-9._~+\/=-]{16,}/i],
      ["URL credentials",      qr{://[^/\s:@]+:[^/\s@\[\$]{3,}@}],
      # A bare TypeScript type after the name, such as "secret: string", is a declaration, not a value
      # A kebab-case value such as "category-dining" is a design token name, not a secret
      # So is a CSS custom property name such as "--category-coffee", a categoryToken(...) call,
      # and a .match(/ease-.../) or .match(/time-.../) read of a motion token.
      # Code that passes a token along by name is not a value: a name that contains token or secret and no digits
      # (update.accessToken, tokenB, secrets.secret, tokens[0]), a _name, tokenName(...), x.find(...),
      # a /^var\(...)/ pattern and a short fixture such as "access-1". A real Plaid key or token is still caught
      ["secret-named value",   qr/\b[A-Za-z0-9_.-]*(?:password|passwd|pwd|secret|token|api[_-]?key|apikey|access[_-]?key|private[_-]?key)["\x27]?\s*[:=]\s*(?!"?[a-z]+(?:-[a-z]+)+["\x27,\s])(?!"--[a-z]+(?:-[a-z]+)*")(?!categoryToken\()(?!\w+\.match\(\/[^\n]*(?:ease|time)-)(?!(?:string|number|boolean|unknown|any|void|never|Promise|Record|Map|Set|Array|Readonly|Partial)\b)(?!(?:(?:[A-Za-z_]\w*\??\.)*[A-Za-z_]*(?:token|secret)[A-Za-z_]*(?:\[\d\])?|_[A-Za-z_]+)(?:[\s,;)}\]]|$)|tokenName\(|[A-Za-z_]\w*\.find\(|\/\^var\\\(|\"[a-z]+-\d{1,3}\")(?:"[^"\n\[\$]{6,}"|\x27[^\x27\n\[\$]{6,}\x27|[^\s"\x27,;\[\$<{(]{6,})/i],
    );
    while (my $line = <STDIN>) {
      for my $r (@rules) {
        print "$.:$r->[0]\n" if $line =~ $r->[1];
      }
    }
  ' <"$f" 2>/dev/null)"
  if [ -n "$out" ]; then
    while IFS= read -r hit; do
      printf 'POSSIBLE SECRET  %s:%s  (%s)\n' "$f" "${hit%%:*}" "${hit#*:}"
    done <<<"$out"
    found=1
  fi
done

if [ "$found" -eq 1 ]; then
  echo "Scan failed. Remove or redact the above, rotate anything real, then run again." >&2
  exit 1
fi
echo "Scan clean: ${#files[@]} files checked."
