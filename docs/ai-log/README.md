# AI log
How the owner and Kiro worked together, as it happened. Kiro hooks write one file, `ai-log.md`, for every day, and only ever append. Each entry is headed with its date and time, such as `## 2026-12-28 03:48 Prompt`.
The file contains three kinds of entry:
- **Prompt:** the owner's exact words. A detected secret is replaced with `[REDACTED: secret]` before the file is written.
- **Changes:** changed file names with a one-line summary each. No file contents or diffs.
- **Decisions:** what was decided and the reason the owner gave. If none was given, the entry says `Reason: not stated`. Reasons are never invented.
Earlier versions of this log were split into one file for each day (`2026-12-24.md` to `2026-12-28.md`). They were joined into `ai-log.md` in the same order, with the date added to each heading, and nothing else changed. The old day files are still in the git history.
Hooks: `.kiro/hooks/log-prompt.json` and `.kiro/hooks/log-turn.json`. Script and tests: `.kiro/scripts/`.
