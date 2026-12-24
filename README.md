# nymbus-assessment-morgan

A public repository for cloning and launching. It holds a personal finance app, built with Kiro. No app code yet: this is the starting point.

## Repo map

| Path | What it is |
|---|---|
| `docs/product-context.md` | Problem, audience, assumptions, scope, privacy rules and open questions |
| `docs/epics.md` | The requirements, and which spec covers each one |
| `docs/requirements.md` | The decided requirements, the build order and the owner's reasons |
| `.kiro/specs/` | The Kiro specs: requirements, design and tasks for each one |
| `docs/ai-log/` | A running log of how we work together: one file per day, with exact prompts, what changed, and decisions with reasons |
| `design-reference/` | The wireframed design: tokens, motion, helpers, sample data, screen specs and pictures. Start with `START-HERE.md` |
| `.kiro/steering/design-system.md` | Design rules that guide every Kiro chat |
| `.kiro/steering/working-style.md` | How the owner likes to work with Kiro |
| `.kiro/steering/architecture.md` | The approach: one small server, a swappable data source, and a masking gate |
| `.kiro/steering/data-and-privacy.md` | The two sample files and the approved list of fields the browser may receive |
| `.kiro/hooks/` | Kiro hooks that write the AI log |
| `.kiro/scripts/` | Scripts the hooks and the pre-commit check run |

## The AI log

Kiro hooks write `docs/ai-log/YYYY-MM-DD.md` automatically.

- Prompts are logged exactly as written. A detected secret is replaced with `[REDACTED: secret]` before anything reaches disk.
- Each turn lists changed file names with a one-line summary. File contents and diffs are never logged.
- Decisions are logged with the reason the owner gave. If none was given, the log says `Reason: not stated`. Reasons are never invented.

## Known limits

- Purchases with no category, or a low-confidence one, are skipped by the review, and nobody is asked about them yet. Asking once ("Needs a category") arrives in the next version.

## Secrets

Secrets never go in this repo, the logs or chat. Plaid keys and tokens stay on the server. Use Plaid Sandbox or made-up data only. Before committing, run:

```sh
.kiro/scripts/scan-secrets.sh
```
