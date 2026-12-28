---
inclusion: always
---

# Working style

How the owner likes to work with Kiro in this repo.

## Decisions

- When a decision is needed, ask one multiple-choice question at a time.
- Put the recommended option first and mark it "(Recommended)".
- Always include an "Other" option so the owner can answer in their own words.
- Do not turn items marked *(suggested)* in `docs/product-context.md` into requirements without asking.

## Secrets

- Secrets never go in the repo, the logs or the chat. This includes API keys, tokens, passwords and private keys, and Plaid keys and tokens.
- Never write, echo or ask for a secret. If the owner pastes one, do not repeat it. Say a secret was shared and suggest rotating it.
- Keep secrets in environment variables or a vault, and keep `.env*` files out of git.

## The AI log (`docs/ai-log/`)

- The log is one file, `docs/ai-log/ai-log.md`, for every day. Each entry is headed with its date and time.
- Hooks write the log. Prompts are logged exactly, with secrets replaced by `[REDACTED: secret]`.
- Log what changed as file names plus a one-line summary each. Never log file contents or diffs.
- Log decisions with the reason the owner gave, in the owner's words where possible.
- Accepting my recommendation or approving a plan is not a missing reason. Never flag it. Log it as "Accepted the recommended option" or "Approved the plan", with `Reason: not stated`.
- If the owner makes their own choice (picks "Other" or turns down my recommendation) and gives no reason, flag that first and ask for it. If the owner presses on without one, log `Reason: not stated`.
- Never invent or infer a reason the owner did not give.

## Git

- Work stays local. Never push.
- Offer a local commit at sensible points. Run `.kiro/scripts/scan-secrets.sh` first, propose the files and message, and wait for approval before committing.
- After a task's demo works and the scan is clean, remind the owner that a push is appropriate and walk them through it step by step.
