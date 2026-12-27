# Bug Fixer handoff: adversarial review findings

Source: `semantic-review/2026-12-26-210341-pr-local.md` (review of `main`, no source diff).
Baseline: 647 tests pass and `tsc` is clean. None of these bugs is caught by an existing test.
Line numbers come from the reviewer and have not been re-checked. Confirm each one before changing code.

## Ground rules for the fixer

- Never read, print, grep into or log `.env*` files or any secret. Exclude them from every search.
- Plaid Sandbox or made-up data only. Work stays local. Never push.
- Each fix needs a failing test first, then the fix, then a passing run of the full suite and `tsc`.
- Follow `docs/data-and-privacy.md` and the design-system rules. No red, and no one-off values where a token exists.
- Do not change anything outside the bug being fixed. Report anything else you find instead of fixing it.
- Run `.kiro/scripts/scan-secrets.sh` before proposing a commit.

## Fix order

B1, B2, B3, B4, B5, B6 (server and data), then B7, B8, B9 (screens), then B10.

---

## B1. Idle sessions are never swept (High, confirmed)

- **Where:** `server/session.ts:62`, `:79-86`, `:157-158`; `server/index.ts:11`; `server/app.ts:61`, `:143`.
- **Expected:** A session idle for 24 hours ends. Ending it removes the Plaid Item. A removal that failed is retried.
- **Actual:** `sweep` is only called from `server/integration.test.ts:137,153`. The running server never calls it. `store.get` ignores session age, so a stale cookie revives its session and resets the idle clock. Items parked on `retryRemoval` are never retried.
- **Repro:** Connect a sandbox bank, advance the clock 25 hours, call `/api/purchases`. It returns 200.
- **Fix direction:** Run `sweep` on a timer from server startup, and clear the timer on shutdown. Make `store.get` treat an expired session as missing. Retry parked removals on each sweep.
- **Acceptance:** A test with a fake clock shows a 25-hour-idle session returns no data and its Plaid Item removal is called. A failed removal is retried on the next sweep.

## B2. Masking gate checks field names, not values (High, confirmed)

- **Where:** `server/mask.ts:16`, `:28`, `:30`, `:33`; `server/plaid/adapter.ts:19-29`; `server/mask.messy.test.ts:4`.
- **Expected:** Only approved fields leave the server, and each value is valid for its field.
- **Actual:** These probes passed the gate unchanged:
  - `date` of `"2026-12-24 acct 123456789 John Smith"` (only the prefix is checked).
  - `category` of `FOOD_AND_DRINK_COFFEE` or `<img src=x>` (any string is accepted).
  - `id` of `txn_PLAIDRAWID` (a Plaid-style id is accepted).
  - `account` of `••ab` (non-digit mask is accepted).
  - The 40-character cut and digit-run filter on `store` live only in the adapter, not the gate.
- **Fix direction:** Validate values in the gate: strict `YYYY-MM-DD` date, category from the app's known list or empty, server-made opaque id format only, account matching `••` plus two digits, and store length and digit-run rules enforced in the gate. Reject or sanitize invalid values.
- **Acceptance:** `server/mask.messy.test.ts` feeds each probe above and asserts that no unsafe value is in the output. Existing tests still pass.

## B3. Sync can write into the wrong ledger (High, likely)

- **Where:** `server/app.ts:119-123`; `server/ledger.ts:73`.
- **Expected:** A sync result only applies to the ledger that started it.
- **Actual:** After the await, `ledger.apply` runs on whatever ledger is current. Only the cursor update is guarded. If the visitor reconnects or switches to sample mid-sync, bank rows can land in the new ledger, and the sample view can show bank purchases.
- **Repro:** Use a fake Plaid whose `syncPage` is delayed. Change the source while it waits.
- **Fix direction:** Capture the ledger or a connection generation before the await. Discard the result if it no longer matches.
- **Acceptance:** A test with a delayed fake `syncPage` shows that switching source mid-sync leaves the new ledger unchanged.

## B4. Exchange racing "start over" orphans a Plaid Item (Medium, likely)

- **Where:** `server/app.ts:184-197`, `:217-221`.
- **Expected:** No Plaid access token is ever unreachable.
- **Actual:** The exchange writes `session.connection` after the session was deleted. The new access token has no owner and is never removed.
- **Fix direction:** After the exchange await, check the session still exists. If not, remove the new Item at Plaid.
- **Acceptance:** A test deletes the session during a delayed exchange and asserts the Plaid removal is called for the new token.

## B5. Proxy and cookie hardening (Medium, likely)

- **Where:** `server/app.ts:64`, `:103`; `server/session.ts:60-77`, `:118-129`.
- **Expected:** The new-session limit cannot be bypassed by a forged header. Memory use is bounded. The session cookie is `Secure` on a hosted copy.
- **Actual:** `trust proxy` is hard-coded to 1, so a forged `X-Forwarded-For` can bypass the limiter. The session and limiter maps are unbounded. The cookie's `Secure` flag depends on `req.secure`, so it is missing if the proxy doesn't forward `X-Forwarded-Proto`.
- **Fix direction:** Make `trust proxy` configurable by environment variable with a safe default. Cap the session and limiter maps and evict expired entries. Document the proxy settings the host must provide.
- **Acceptance:** Tests cover a forged header being ignored when the proxy isn't trusted, the map caps, and the cookie flag.
- **Note:** This depends on the hosting choice in the technical spec. Ask the owner before picking defaults.

## B6. Split pending/posted batch loses the opaque id (Low to medium, possible)

- **Where:** `server/ledger.ts:47-58`, `:70`.
- **Expected:** When a pending purchase posts, the opaque `id` stays the same (`docs/data-and-privacy.md`, rule 3).
- **Actual:** If Plaid removes the pending id in one sync and adds the posted row in a later one, the posted row gets a new id and its rating is orphaned.
- **Fix direction:** Keep a short-lived link from removed pending ids so a later posted row can inherit the id. Match on the `pending_transaction_id` Plaid provides on the posted row.
- **Acceptance:** A ledger test with two separate batches keeps the same opaque id.

## B7. Dining card text contrast is 4.48:1 (Low, confirmed)

- **Where:** `src/a11y/colors.test.ts:84`, `:97`. The tokens are `--ink` on `--category-dining`.
- **Expected:** At least 4.5:1 in every state (design-system rule 6).
- **Actual:** 4.48:1, and the test allow-lists it and asserts it stays below 4.5.
- **Fix direction:** Do not edit `design-reference/tokens.css` silently. Ask the owner whether to change the token color, switch the text to white on this category, or accept the exception. Then remove the allow-list entry.
- **Acceptance:** The contrast test passes without an allow-list for dining.

## B8. Arrow keys can rate while a button has focus (Low, possible)

- **Where:** `src/screens/ReviewScreen.tsx:345-359`.
- **Expected:** Arrow keys rate the card, but not when focus is on a control that uses the keys itself.
- **Actual:** The handler is on `window` and only excludes inputs and dialogs. ArrowLeft or ArrowRight with a button focused can rate the current card.
- **Fix direction:** Ignore the keys when the event target is a button, link or other interactive control, unless the focus is on the card area.
- **Acceptance:** A test shows a rating key press from a focused unrelated button doesn't rate. Arrow keys from the card still rate.

## B9. Raw hex values instead of tokens (Low)

- **Where:** `src/screens/setup/ProblemScreen.tsx:82`; `src/styles/import-screens.css:12`, `:39`, `:111`, `:142`.
- **Expected:** Tokens only (design-system rule 1).
- **Fix direction:** Replace each value with the matching token. If none matches, report it instead of inventing one.
- **Acceptance:** A search of `src/` finds no raw hex outside token definitions. No visual change.

## B10. "Today" is computed in UTC (Low, possible)

- **Where:** `server/app.ts:86`.
- **Expected:** "Last week" matches the visitor's local calendar day.
- **Actual:** UTC is used, so the window can shift a day on US evenings.
- **Fix direction:** Ask the owner first: use the browser's date sent with the request, or a fixed demo time zone.
- **Acceptance:** A test with an evening local time returns the expected week.

---

## Not in scope here

- The Spending and All tabs are not built (`docs/requirements.md:39`), so their totals rule is not reviewed.
- Account text is never rendered, so ••42 is untested rather than broken.
- Visual bugs and experience changes from the owner's notes are separate specs.
