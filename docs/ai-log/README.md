# AI log

How the owner and Kiro worked together, as it happened. Kiro hooks write one file per day, `YYYY-MM-DD.md`, and only ever append.

Each day file contains:

- **Prompt:** the owner's exact words. A detected secret is replaced with `[REDACTED: secret]` before the file is written.
- **Changes:** changed file names with a one-line summary each. No file contents or diffs.
- **Decisions:** what was decided and the reason the owner gave. If none was given, the entry says `Reason: not stated`. Reasons are never invented.

Hooks: `.kiro/hooks/log-prompt.json` and `.kiro/hooks/log-turn.json`. Script and tests: `.kiro/scripts/`.
