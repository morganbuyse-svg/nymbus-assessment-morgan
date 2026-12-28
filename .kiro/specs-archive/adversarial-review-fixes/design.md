# Bugfix Design

## Overview

Ten defects from the adversarial review are fixed in one spec. Each fix follows the handoff rules: a failing test first, then the fix, then the full suite and `tsc`. The server fixes keep the existing structure (`session.ts`, `app.ts`, `mask.ts`, `ledger.ts`, `config.ts`). The screen fixes are small and local. Nothing outside the ten bugs is changed. Anything else found is reported.

Decisions the owner made:

- B5: `trust proxy` is off by default and read from `TRUST_PROXY`.
- B7: the dining token is lightened slightly so `--ink` passes. The proposed value is shown to the owner before `design-reference/tokens.css` is edited.
- B10: the browser sends its local date. The server validates it and falls back to UTC.

## Glossary

- **Bug_Condition (C)**: the input or state in which a defect shows up.
- **Property (P)**: what the fixed code does under that condition.
- **Preservation**: behavior outside the condition that must not change.
- **Sweep**: `SessionStore.sweep(now)`. Removes Plaid Items of idle sessions, then deletes them.
- **Idle limit**: `IDLE_MS`, 24 hours.
- **Masking gate**: `maskPurchase` in `server/mask.ts`. The last step before a purchase leaves the server.
- **Opaque id**: the server-made purchase id (`p_<uuid>` from the ledger, or an id from the sample file).
- **Ledger generation**: the ledger object a session held when a sync or exchange began.

## Bug Details

### Bug Condition

```
FUNCTION isBugCondition(X)
  INPUT: X, a request, a purchase, a ledger batch, a key press or a style value
  OUTPUT: boolean

  RETURN (X.sessionIdle >= IDLE_MS AND server is running)                      // B1
      OR (X.purchase has a value that is not valid for its field)               // B2
      OR (X.syncFinishes AND X.session.ledger != X.ledgerAtStart)               // B3
      OR (X.exchangeFinishes AND X.session no longer exists)                    // B4
      OR (X.forwardedHeader forged OR X.mapSize > cap OR X.cookieNotSecure)     // B5
      OR (X.postedRow.pending_transaction_id removed in an earlier batch)       // B6
      OR (contrast(ink, category-dining) < 4.5)                                 // B7
      OR (X.arrowKey AND X.target is an interactive control outside the card)   // B8
      OR (X.styleValue is a raw hex where a token exists)                       // B9
      OR (X.localDate != utcDate)                                               // B10
END FUNCTION
```

### Examples

- B1: connect a sandbox bank, advance the clock 25 hours, call `/api/purchases`. It returns 200 instead of no data.
- B2: `date` of `"2026-12-24 acct 123456789 John Smith"` passes the gate unchanged.
- B3: a delayed `syncPage` resolves after the visitor picks sample data. Bank rows land in the sample ledger.
- B4: start over while the exchange waits. The new access token is stored on a deleted session.
- B6: sync 1 removes pending `A`, sync 2 adds posted `B` with `pending_transaction_id = A`. `B` gets a new id.
- B8: focus the "Back" button and press ArrowRight. The card is rated worth it.
- B10: it is 9 pm on December 24 in New York. The server's today is December 25.

## Expected Behavior

### Expected Correct Behavior

- Idle sessions are swept on a timer, treated as missing when stale, and failed removals are retried (2.1 to 2.3).
- The gate accepts only valid values per field (2.4 to 2.8).
- A sync or exchange that outlives its ledger or session has no effect on any live state, and an exchange's Item is removed (2.9, 2.10).
- Proxy trust comes from `TRUST_PROXY`, the maps are capped, and the cookie is `Secure` when hosted (2.11 to 2.13).
- A posted row inherits the opaque id of a pending purchase removed in an earlier batch (2.14).
- The dining card passes 4.5:1 with no allow-list (2.15).
- Arrow keys from other controls do not rate (2.16). No raw hex remains in the listed files (2.17).
- Today comes from the validated browser date, else UTC (2.18).

### Preservation Requirements

Requirements 3.1 to 3.13 hold. In particular: active sessions are served and refreshed, start over is unchanged, valid purchases keep the approved shape, sample ids pass the gate, same-ledger syncs apply cursor and rows together, and sample mode keeps its fixed demo date.

## Hypothesized Root Cause

- **B1:** `sweep` exists but nothing in `server/index.ts` or `app.ts` schedules it. `get` returns any stored session regardless of `lastSeen`, and `sessionMiddleware` then refreshes `lastSeen`.
- **B2:** `maskPurchase` checks types and a date prefix only. The adapter does the store cleaning, so any caller that skips the adapter bypasses it. The gate has no list of known categories or id format.
- **B3:** `/api/import/check` guards only the cursor update with `session.connection === connection`. `session.ledger.apply` reads `session.ledger` after the await.
- **B4:** The exchange handler writes `session.connection` after the await without checking that the store still holds the session.
- **B5:** `app.set("trust proxy", 1)` is a constant. The two maps only grow. `setSessionCookie` uses `req.secure`, which is false behind a proxy that does not forward the protocol.
- **B6:** `upsert` looks up `pending_transaction_id` only among live entries. A pending entry removed earlier is gone.
- **B7:** `--category-dining` luminance is about 0.2043. Ink needs about 0.2047 for 4.5:1.
- **B8:** The `keydown` handler is on `window` and skips only inputs and dialogs.
- **B9:** Five one-off values were written where tokens exist or should exist.
- **B10:** `loadForSession` uses `new Date().toISOString()`.

## Correctness Properties

### Property 1: Expired sessions are missing, active sessions are kept

_For any_ session and any clock value, `store.get` SHALL return the session when it has been idle for less than `IDLE_MS`, and SHALL return `undefined` without changing its idle clock when it has been idle for `IDLE_MS` or more.

**Validates: Requirements 2.2, 3.1**

### Property 2: The masking gate emits only valid values

_For any_ input object, whatever `maskPurchase` returns SHALL be `null` or a purchase where: `date` is a real calendar date in `YYYY-MM-DD`; `category` is empty or a known category id; `id` is a server-made opaque id; `account` is empty or `••` plus two digits; `store` is at most 40 characters with no token holding a run of four or more digits; and the keys are exactly the approved list.

**Validates: Requirements 2.4, 2.5, 2.6, 2.7, 2.8, 3.3**

### Property 3: Session and limiter maps stay within their caps

_For any_ sequence of session creations and limiter calls with any clock values, the number of stored sessions and limiter keys SHALL never exceed the configured cap, expired entries SHALL be evicted before a new entry is refused, and an entry that is not expired SHALL never be evicted to make room.

**Validates: Requirements 2.12**

### Property 4: A posted purchase keeps its opaque id across batches

_For any_ pending purchase and any number of unrelated batches between the batch that removes it and the batch that adds its posted row (zero or more), the posted row SHALL have the same opaque id and the same place in the order as the pending purchase had.

**Validates: Requirements 2.14, 3.8**

### Property 5: Today is the valid browser date, else UTC

_For any_ client date string and any server time, the date used as today SHALL be the client date when it is a real `YYYY-MM-DD` within one day of server time, and SHALL be the UTC date otherwise.

**Validates: Requirements 2.18**

### Property 6: A late sync or exchange affects no live state

_For any_ change made while a sync or exchange is waiting (switch to sample, reconnect, or start over), the live ledger and connection SHALL be exactly what they were before the late result arrived, and an Item created by a late exchange SHALL be removed at Plaid.

**Validates: Requirements 2.9, 2.10, 3.5**

## Fix Implementation

### Server and data (B1 to B6, B10)

**`server/session.ts`**

- `createSessionStore(plaid, now, options?)`: `get` returns `undefined` when `now() - lastSeen >= IDLE_MS`. It does not delete (the sweep owns removal, so a failed Item removal is still retried).
- `sweep` keeps its current shape. A session whose removal fails stays, and the next sweep retries it.
- New `startSweeper(store, intervalMs = 5 min, now)` returns `{ stop() }`, using `setInterval(...).unref()`. A sweep error is caught so one failure never stops the timer.
- Caps: `MAX_SESSIONS` (default 10 000) and `MAX_LIMITER_KEYS`. `create()` evicts expired sessions first. When still full it returns `null`, and `ensureSession` answers 503 `{ reason: "busy" }`. The limiter evicts keys whose hits are all outside the window, and refuses new keys at the cap.
- `setSessionCookie` and `clearSessionCookie` take `secure` from config (`hosted`) or `req.secure`, whichever is true.

**`server/index.ts`**: start the sweeper after `listen`, and stop it on `SIGTERM` and `SIGINT`.

**`server/config.ts`**: add `trustProxy: number | false` from `TRUST_PROXY` (unset means `false`, a whole number 1 to 10 means that many hops, anything else throws `ConfigError`), and `hosted: boolean` from `HOSTED=true`. `server/app.ts` uses `app.set("trust proxy", config.trustProxy)`. A short `README` section lists what the host must provide: `TRUST_PROXY=1`, `HOSTED=true`, and `X-Forwarded-For` set by the proxy.

**`server/mask.ts`**

- `id`: accept `p_` plus a UUID (the ledger's format), or an id in the sample file's id set (loaded once from `data/sample-transactions.json`). A Plaid-style id such as `txn_PLAIDRAWID` is rejected. The sample id format is confirmed against the data file when the test is written.
- `date`: strict `^\d{4}-\d{2}-\d{2}$` plus a real-date check.
- `category`: empty, or a member of the known category ids from `src/domain/categories.ts` (shared with the gate through `shared/`). An unknown value becomes empty, so the purchase shows as needing a category.
- `account`: output only `••` plus two digits, else empty.
- `store`: move `storeName` cleaning into a shared helper called by both the adapter and the gate.

**`server/app.ts`**

- B3: in `/api/import/check`, capture `const ledger = session.ledger` before the await. After it, apply only when `session.ledger === ledger && session.connection === connection`. Otherwise respond `{ status: "failed" }` without touching state.
- B4: after `exchangePublicToken`, if `store.get(session.id) !== session`, call `removeItem(accessToken)` (the session is gone, so a failed removal has no retry list. The Plaid error type and code are logged and nothing else) and return false. The handler answers 409 `{ reason: "session-ended" }`.
- B10: `loadForSession` accepts a validated `clientDate`. The client sends it in the `X-Client-Date` header on `/api/purchases` and `/api/import/check`. Validation: real calendar date, within one day of server UTC. Sample mode still prefers the source's own `today`.

**`server/ledger.ts` (B6)**: keep `posted: Map<pendingId, { opaqueId, seq, at }>` filled when a removed id belonged to a pending entry. `upsert` checks it when `pending_transaction_id` has no live entry, and consumes it. Entries expire after 7 days and the map is capped at 1 000.

### Screens (B7 to B9)

- **B7:** compute the smallest lightening of `--category-dining` that gives `--ink` at least 4.5:1, show the value to the owner, then update `design-reference/tokens.css` and the matching `src/` copy if one exists. Remove the allow-list entry in `src/a11y/colors.test.ts`.
- **B8:** in `ReviewScreen.tsx`, the handler returns early when `e.target` is an element matching `button, a, [role="button"], select, summary` that is not inside the card area. The card area gets a `data-card-area` attribute.
- **B9:** replace each listed value with a token. `#B9A8FF`, `#E3EEF9`, `#CFC2FF` and `#FFC93D`, `#FFE27A`, `#F3F9FF` have no exact token. They are reported to the owner, and the nearest token is used only if the owner approves. Values inside `CategoryBadge`, `CategoryShape` and `NiceJobScreen` (white gradient stops) and the CSS mask `#000` are mask and sheen values, not colors, and are reported rather than changed.

## Testing Strategy

### Fix checking

Each defect gets a test that fails on current code and passes after the fix.

| Bug | Test | Style |
|---|---|---|
| B1 | Fake clock: 25 hours idle returns no data and `removeItem` is called. A failed removal is retried next sweep. Sweeper starts and stops. | Example, plus Property 1 |
| B2 | `server/mask.messy.test.ts` feeds every probe from the handoff. A generated test covers Property 2. | Example and property |
| B3 | Delayed fake `syncPage`, source switched mid-sync, new ledger unchanged. | Example (Property 6) |
| B4 | Delayed fake exchange, session deleted, `removeItem` called for the new token. | Example (Property 6) |
| B5 | Forged `X-Forwarded-For` ignored when `TRUST_PROXY` is unset, trusted when set. Caps (Property 3). Cookie `Secure` flag. Config parsing. | Example and property |
| B6 | Ledger test with removal and posted row in separate batches (Property 4). | Property |
| B7 | `colors.test.ts` passes with no dining allow-list. | Example |
| B8 | A focused button does not rate. Arrow keys from the card still rate. | Example (component test) |
| B9 | A repo search test finds no raw hex in the listed files. | Smoke |
| B10 | Evening local time returns the expected week. Invalid or missing date falls back to UTC (Property 5). | Example and property |

### Preservation checking

Run the existing 647 tests first as the baseline. Preservation tests that pass before the fix are written for: sample ids passing the gate (3.4), a same-batch pending-to-posted merge (3.8), applying a batch twice (3.9), the single exchange call for repeated public tokens (3.6), and the sample mode date (3.13). Visual sameness (3.12) is checked by hand against the screens.

### Tools

Property tests use `fast-check` with at least 100 runs each, matching the existing `*.property.test.ts` files. Server tests use the existing integration test setup with fake Plaid APIs and an injected clock.
