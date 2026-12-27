# Design Document

## Overview

This feature takes a new person from the welcome screen to their first review. It adds the intro and setup screens (01 to 07), importing and the last week badge (08, 09), every problem screen (20, 21, 22, 25 and a new one for our own server not answering), the settings sheet, and start over (19). It builds on the review-and-dashboard design and reuses its app, Express server, masking gate, domain layer, reducer pattern, tokens and test tools (Vitest, React Testing Library, fast-check, Supertest). Nothing here may start before that spec's tasks are done.

Key decisions:

- **The visitor chooses the source inside the app. `DATA_SOURCE` only limits the server.** `sample` or unset means no bank is offered. `plaid` means each visitor may choose sample or bank. Blank values count as unset.
- **A server-side visitor session holds everything private.** A random HttpOnly cookie finds an in-memory record with the visitor's source, Plaid access token, sync cursor and purchases. Every route reads only the session the cookie finds, so no request can name another visitor's data.
- **Plaid is behind one small interface, `PlaidApi`.** The real version calls `https://sandbox.plaid.com` with `fetch`. The test stand-in implements the same interface, so tests need no keys and no network. No Plaid SDK is added.
- **The browser's Plaid window is behind `LinkLauncher`.** The real version loads Plaid's script only when "Choose my bank" is tapped. The test stand-in calls the same callbacks without a script.
- **Import and problem screens come from one pure state machine,** `importMachine`. It takes events (token ready, window closed, check result, time passing) and returns the next state and effects. Every problem screen follows from its state, so every path can be property-tested.
- **Purchases get server-made opaque ids.** A ledger per session merges Plaid updates by Plaid's transaction id, and keeps the same opaque id when a pending purchase posts under a new id. Retrying can't duplicate a purchase or orphan a rating.
- **One connection per visitor.** A new connection replaces the old one and the old Item is removed at Plaid. Removals that fail are kept on a retry list and retried by start over or session end.
- **Start over is all or retry.** The server removes the Plaid Item first, then deletes the session. Only after that does the browser clear itself. A failure at any step leaves a state the person can retry from.
- **The browser never sees an error string.** The API client turns every failure into one of a few fixed kinds, and screens show only fixed copy.
- **The setup record is separate from the review state.** `worth-it/setup` is new. `worth-it/review` belongs to the review spec. Spending types feed the review spec's `selectReviewSet` as its `discretionary` set.
- **Plaid facts used, from Plaid's current docs:** link tokens are made on the server with `/link/token/create` and are short-lived and per session. The window returns a one-time public token that expires in 30 minutes. `/item/public_token/exchange` turns it into an access token that stays on the server. `/transactions/sync` is cursor-based, and when the bank isn't ready it returns no transactions and an empty cursor, and reports `transactions_update_status`. If sync changes while paging, the whole loop must restart. `/item/remove` ends the connection and is the recommended way to disconnect.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    Rec[(worth-it/setup)] <--> SR[setupReducer]
    SR --> Route[startScreen]
    IM[importMachine] --> Route
    Api[apiClient] <--> IM
    Launch[LinkLauncher] <--> IM
    Route --> Screens[01 to 09, 19 to 22, 25, 26, Settings]
    Rev[(worth-it/review)] --> Route
  end
  subgraph Server
    Cfg[readConfig] --> App[createApp]
    App --> Sess[SessionStore + cookie]
    Sess --> Led[Ledger]
    App --> Plaid[PlaidApi]
    Samp[sampleSource] --> Led
    Led --> Adapter[plaidToSource / classify]
    Adapter --> Gate[maskPurchase]
    Gate --> Out["/api/purchases"]
  end
  Api <--> App
  Plaid -.-> Sandbox[(Plaid Sandbox)]
  Launch -.-> PlaidLink[(Plaid window)]
```

Setup flow:

```mermaid
stateDiagram-v2
  [*] --> S01
  S01 --> S02 --> S03 --> S04 --> S05
  S01 --> S05: Skip
  S05 --> S06 --> S07
  S07 --> Notice: Choose my bank, no keys
  Notice --> S07
  S07 --> Link: Choose my bank
  Link --> S20: closed early
  Link --> S21: error
  Link --> S08: success
  S07 --> S08: Try sample data
  S08 --> S22: 30 s not ready
  S08 --> S25: ready, none this week
  S08 --> S21: sync fails
  S08 --> S26: server not answering
  S08 --> S09: ready
  S20 --> Link: Try again
  S21 --> Link: Try again
  S22 --> S08: Try again
  S25 --> S08: Try again
  S25 --> Link: Connect a different bank
  S20 --> S08: Try sample data
  S09 --> Review: Classify my choices
  S09 --> Dashboard: See my dashboard
```

Request flow for a bank import:

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as Server
  participant P as Plaid
  B->>S: POST /api/plaid/link-token
  S->>P: link/token/create
  S-->>B: linkToken
  B->>P: open Plaid window (token)
  P-->>B: public token (onSuccess)
  B->>S: POST /api/plaid/exchange
  S->>P: item/public_token/exchange
  S-->>B: ok (access token stays here)
  loop every 3 s, up to 30 s
    B->>S: POST /api/import/check
    S->>P: transactions/sync (all pages)
    S-->>B: waiting, ready or failed
  end
  B->>S: GET /api/purchases
  S-->>B: purchases and today, masked
```

Repo layout (additions):

```
.env.example            every variable, blank, with one-line comments
server/config.ts        readConfig
server/session.ts       SessionStore, cookie, expiry sweep, rate limit
server/ledger.ts        Ledger
server/plaid/api.ts     PlaidApi interface, realPlaidApi, PlaidError
server/plaid/sync.ts    syncAll
server/plaid/classify.ts, adapter.ts   category rules, plaidToSource
server/routes/*.ts      config, source, plaid, import, purchases, start-over
src/setup/              record.ts, picks.ts, route.ts, lastWeek.ts, importMachine.ts, problems.ts, settings.ts
src/api/client.ts       typed calls with timeouts and fixed result kinds
src/plaid/launcher.ts   LinkLauncher, realLauncher
src/screens/setup/      Intro, Values, SpendingTypes, Connect, Importing, LastWeek, Problem, SettingsSheet, DeleteData
tests/support/          fakePlaid.ts, fakeLauncher.ts, noPlaidNetwork.ts, secretScan.ts
```

## Components and Interfaces

### Server configuration

```ts
type Config = {
  port: number;                       // PORT, default 3000
  dataSource: "sample" | "plaid";     // DATA_SOURCE, blank or unset = "sample"
  bankAvailable: boolean;             // dataSource === "plaid"
  plaid?: { clientId: string; secret: string };   // present only when bankAvailable
};
readConfig(env: Record<string, string | undefined>): Config   // throws ConfigError with a safe message
```

Rules, with blanks treated as unset:

- `DATA_SOURCE` other than `sample` or `plaid`: throw "DATA_SOURCE must be sample or plaid, got <value>". The value is echoed because it is a mode name, never a secret; if it is longer than 20 characters it is cut.
- `plaid` with `PLAID_CLIENT_ID` or `PLAID_SECRET` missing: throw naming the variable only.
- `plaid` with `PLAID_ENV` set to anything but `sandbox`, or unset: throw "Only PLAID_ENV=sandbox is supported". The explore script already does the same.
- `.env` is read by `scripts/start.mjs` with `process.loadEnvFile` when the file exists. Tests never call it.

`.env.example` lists `PORT`, `DATA_SOURCE`, `PLAID_CLIENT_ID`, `PLAID_SECRET` and `PLAID_ENV`, each blank. A smoke test checks that its names equal the names `readConfig` reads, and that every value is blank.

### Plaid interface (server)

```ts
interface PlaidApi {
  createLinkToken(userRef: string): Promise<{ linkToken: string }>;
  exchangePublicToken(publicToken: string): Promise<{ accessToken: string }>;
  syncPage(accessToken: string, cursor: string | null): Promise<SyncPage>;
  removeItem(accessToken: string): Promise<void>;
}
type SyncPage = { added: PlaidTxn[]; modified: PlaidTxn[]; removed: { transaction_id: string }[];
  accounts: { account_id: string; mask: string | null }[]; nextCursor: string; hasMore: boolean;
  status: "NOT_READY" | "INITIAL_UPDATE_COMPLETE" | "HISTORICAL_UPDATE_COMPLETE" | "UNKNOWN" };
class PlaidError extends Error { readonly type: string; readonly code: string }  // nothing else is kept
```

`realPlaidApi(clientId, secret, fetch)` posts JSON to `https://sandbox.plaid.com`, sending the client ID and secret as `PLAID-CLIENT-ID` and `PLAID-SECRET` headers so they never sit in a body. It times out after 15 seconds. On a non-2xx answer it reads only `error_type` and `error_code` from the body, throws `PlaidError`, and discards the rest. The link token request sends `client_name: "Worth It"`, `products: ["transactions"]`, `country_codes: ["US"]`, `language: "en"` and `user.client_user_id` set to the session's random `userRef`. It sends no `redirect_uri` and no webhook, so OAuth banks aren't supported and nothing calls back.

`syncAll(api, accessToken, cursor)` reads every page until `hasMore` is false and returns `{ added, modified, removed, accounts, nextCursor, ready }`. `ready` is true when the last page's status is `INITIAL_UPDATE_COMPLETE` or `HISTORICAL_UPDATE_COMPLETE` and `nextCursor` is not empty. On `TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION` it restarts from the original cursor, up to three times. Any other `PlaidError` propagates. Nothing is applied until all pages are read.

### Classification and masking

`classify(txn)` is the `classify` function from `scripts/plaid-sandbox-explore.mjs`, moved to `server/plaid/classify.ts` unchanged in behavior (it implements `docs/plaid-category-rules.md`, including its two Kiro assumptions). It returns `{ kind: "skip" }` for income, transfers and credit card payments, `{ kind: "purchase", category: string | null }` otherwise, with `null` for no category or LOW or UNKNOWN confidence.

`plaidToSource(txn, mask, opaqueId)` builds the object the masking gate reads: `{ id: opaqueId, store, amount, date, category, status, accountMask }`. It picks fields one by one, so nothing else travels on. `store` is `merchant_name` or `name`, with every whitespace-separated token that contains a run of four or more digits dropped (the script's `scrub`), cut to 40 characters, or "Purchase" when nothing is left. The script's `NAME_FIXES` stays in the script because it is hand-made for the sample file.

`maskPurchase` from the review spec changes in two ways: `account` is `"••"` plus the last two characters of the mask, or `""` when there is no usable mask, and a missing mask no longer drops the purchase. Everything else is unchanged, and it still outputs only the Approved_Fields.

### Sessions, ledger and routes

```ts
type Session = { id: string; userRef: string; source: "sample" | "bank" | null;
  connection: { accessToken: string; cursor: string | null } | null;
  retryRemoval: string[];                 // access tokens of Items still to remove
  exchanged: Map<string, "ok">;           // SHA-256 of each public token already exchanged
  ledger: Ledger; lastSeen: number };
interface SessionStore { get(id: string): Session | undefined; create(): Session; delete(id: string): void;
  sweep(now: number): Promise<void> }     // idle for 24 h: remove Items at Plaid, then delete
```

The cookie is `wi_sid`, a 32-byte random value in base64url, `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Secure` when the request is HTTPS (`trust proxy` is on for hosts). The server never reads a session id, token or Item id from a body, query or other header. State-changing routes require a JSON content type and reject an `Origin` header that doesn't match the host. A small in-memory limiter allows 10 link tokens and 60 import checks and purchase fetches per minute for each session, and 20 new sessions per minute for each address.

`Ledger` holds `Map<plaidTransactionId, { opaqueId, source }>` plus the account masks. `apply(batch)` handles `added`, then `modified`, then `removed`, in that order. An added purchase whose `pending_transaction_id` is already in the ledger takes over that entry's opaque id. An entry whose update now classifies as `skip` is deleted. Applying the same batch again changes nothing. `list()` returns gate inputs ordered by date, newest first, then by first-seen order. Opaque ids are `p_` plus a random UUID made when a purchase is first seen. For sample data the ledger is filled once from the file and keeps the file's ids.

| Route | Does | Answers |
|---|---|---|
| `GET /api/config` | Reports whether a bank is offered | `{ bankAvailable }` and nothing else |
| `POST /api/source/sample` | Ends any connection (removing the Item first), sets the source to sample, creates the session and cookie if needed | `{ ok: true }` |
| `POST /api/plaid/link-token` | Makes a link token for this session | `{ linkToken }`, or `{ reason: "link-token-failed" }` (502), `not-configured` (404) |
| `POST /api/plaid/exchange` | Exchanges a public token once. A repeat of the same token answers `ok` without a new connection. A new success replaces the old connection and removes its Item | `{ ok: true }`, or `{ reason: "exchange-failed" }` (502) |
| `POST /api/import/check` | Sample: ready at once. Bank: runs `syncAll`, applies it, and reports | `{ status: "waiting" }`, `{ status: "ready", lastWeekCount }`, or `{ status: "failed" }`. All are HTTP 200 |
| `GET /api/purchases` | Masked purchases and `today` from this session's ledger | `{ purchases, today }`, or `{ reason: "no-source" }` (409) |
| `POST /api/start-over` | Removes every Item (connection and retry list), then deletes the session and clears the cookie. No session means success | `{ ok: true }`, or `{ reason: "remove-failed" }` (502) |

`today` is the file's `today` for sample data and the server's UTC date for a bank. `lastWeekCount` is computed on the server with the same `lastWeekCount(purchases, today)` function the browser tests use. Logging goes through one typed function that takes only `{ route, status, count?, plaidErrorType?, plaidErrorCode? }`, so a secret, token, body or store name can't be logged by mistake.

### Browser logic (`src/setup/`)

```ts
type PickId = string;
togglePick(picked: PickId[], id: PickId, max: number | null): PickId[]   // max 5 for values, null for spending types
canAdvance(picked: PickId[]): boolean                                  // at least one

startScreen(rec: SetupRecord, review: ReviewState, bank: { available: boolean }): ScreenId
lastWeekCount(purchases: Purchase[], today: string): number            // seven days ending today, not pending, not refund
applySpendingTypes(rec, review, types): { rec; review }                // ratings and saved review ids untouched
canChangeSource(rec, review, bankAvailable: boolean, connectionGone: boolean): boolean
serializeSetup(rec): string;  deserializeSetup(text: string | null): SetupRecord   // never throws
```

`startScreen` checks in order: intro not done → 01; values empty → 05; spending types empty → 06; no source → 07; import not done → 08; first review not started → 09; otherwise the review spec's `currentScreen`. "First review started" means `review.review !== null || review.firstReviewDone`.

`importMachine` is a reducer `(state, event) => { state, effects }`:

```ts
type ImportState =
  | { tag: "idle" }
  | { tag: "getting-token" } | { tag: "link-open" } | { tag: "exchanging" }
  | { tag: "importing"; waitingSince: number; holdUntil: number }
  | { tag: "done"; lastWeekCount: number }
  | { tag: "problem"; kind: "closed" | "error" | "slow" | "no-recent" | "server-down"; retry: "bank" | "check" | "action" };
type ImportEvent =
  | { t: "choose-bank" } | { t: "choose-sample"; now: number }
  | { t: "token-ok" } | { t: "link-success" } | { t: "link-exit"; hadError: boolean } | { t: "link-load-failed" }
  | { t: "exchange-ok"; now: number }
  | { t: "check"; result: "waiting" | "failed" | { ready: number }; now: number }
  | { t: "failure"; kind: "reason" | "unreachable" } | { t: "tick"; now: number } | { t: "retry"; now: number };
type Effect = "request-token" | "open-link" | "exchange" | "check-after-3s" | "set-sample" | "wait-for-hold";
```

Rules: `link-exit` with no error gives `closed` (screen 20). Any error, a window that can't load, a token or exchange reason code, or a `failed` check gives `error` (21). `waiting` for 30 seconds from `waitingSince` gives `slow` (22). A ready check with count 0 gives `no-recent` (25). An unreachable server, a timeout or a bad shape gives `server-down` (26). A ready check with count at least 1 gives `done`, but only once `now >= holdUntil` (1.5 seconds after a sample import starts), so sample importing is readable. `retry` from `closed` or `error` re-runs `request-token`, from `slow` or `no-recent` re-runs the check with a fresh `waitingSince`, and from `server-down` repeats the failed action.

`problems.ts` maps `kind` to `{ screen, heading, body, buttons }` from a fixed table. Nothing from a server or Plaid answer ever goes into it.

### API client (`src/api/client.ts`)

Each call uses `fetch` with a 15-second `AbortController`, checks the answer's shape, and returns `{ ok: true, data }` or `{ ok: false, kind: "reason" | "no-source" | "unreachable" }`. The `reason` kind carries only a known code from a fixed list, never the server's text. A network failure, timeout, non-JSON, wrong shape, or a 5xx without a known reason is `unreachable`. A 409 `no-source` is `no-source`. The review spec's `usePurchases` uses this client, and routes `no-source` to the setup logic below instead of its load-failure screen.

When `no-source` arrives and the record says sample, the app calls `POST /api/source/sample` and retries once, silently. When the record says bank, the app sets `source: null` and `importDone: false`, and shows screen 07 with the notice that matches whether the first review has started and whether a bank is offered. Ratings and picks are kept. Old purchase ids are Missing_Purchases to the review logic, which already handles them.

### Plaid window (`src/plaid/launcher.ts`)

```ts
interface LinkLauncher { open(linkToken: string): Promise<
  { kind: "success"; publicToken: string } | { kind: "exit"; hadError: boolean } | { kind: "load-failed" }> }
```

`realLauncher` adds `https://cdn.plaid.com/link/v2/stable/link-initialize.js` to the page the first time `open` is called, calls `Plaid.create({ token, onSuccess, onExit })`, opens it, and destroys the handler when it finishes. A module-level flag refuses a second `open` while one is pending, so a double tap opens one window. The script is never loaded on the sample path. `onExit` with a non-null error gives `hadError: true`. Plaid's own window handles bank logins, and the app builds nothing inside it.

### Screens

- **Intro (01 to 04):** one `IntroScene` stays mounted across the four screens and changes only its step class, so the ring turns without restarting and each screen starts where the last ended. Ring speeds, colors and the transform sequence come from `design-reference/motion.css`. Going back sets a "finished" class with no animation. The pause button writes `motionPaused` to the setup record. With Reduced_Motion on, the scene renders finished, the pause button is hidden and 04 goes straight to 05.
- **Values (05) and Spending types (06):** tiles and cards use `togglePick`, `aria-pressed`, a polite live region for the count, and `canAdvance`. In Edit_Mode they edit a draft, replace the step tag with the count, change the button to "Save", and show a close button in the menu row. Close drops the draft.
- **Connect (07):** the three points are a list. "Choose my bank" starts the machine, or, when no bank is offered, shows the notice and moves focus to "Try sample data". The notice variants from Requirement 12 (criteria 17, 19 and 20) are chosen from `bankAvailable`, the review state and the record.
- **Importing (08) and Last week (09):** step status is text plus an icon, read by screen readers. Pause stops only animation. 09's heading comes from `lastWeekHeading(count)`. Its button is "Classify my choices", or "See my dashboard" when no eligible purchase exists.
- **Problem screens (20, 21, 22, 25, 26):** one `ProblemScreen` takes a `kind` from the table. It uses the `picture-standard` height. Focus moves to its heading on open. Screen 26 is new and uses the screen 21 picture until it has its own. It offers only "Try again". Add it to `design-reference/screens.md` as screen 26 when this spec is built.
- **Settings sheet:** a 44px Settings button fills the Dashboard's empty menu row slot. The sheet traps focus, closes on Escape, returns focus to the button, and has three rows. "Start over" opens screen 19, built as a sheet.
- **Delete data (19):** shows the exact words. "Yes, delete my data" runs `POST /api/start-over`, then clears every `worth-it/` key, then shows 01. A failure at either step stays on 19 with the matching message and keeps the button available. A repeat after a server success is safe because start over with no session answers success.
- **Dashboard empty state:** when no eligible purchase exists, the Dashboard shows the review spec's message, the extra line, and a secondary "Change my spending types" button.

## Data Models

```ts
type SetupRecord = {
  version: 1;
  introDone: boolean;
  values: string[];            // up to 5 of the 12 tile ids
  spendingTypes: string[];     // category keys: dining, shopping, going-out, rides, coffee, subscriptions,
                               // health, travel, housing, groceries, utilities, transit, everything-else
  source: "sample" | "bank" | null;
  importDone: boolean;
  lastWeekCount: number | null;
  motionPaused: boolean;
};
```

Stored under `localStorage` key `worth-it/setup`. A parse failure or unknown version gives the empty record and leaves `worth-it/review` alone. The record has only these keys, so it can hold no purchase, token or key. Start over removes every key that starts with `worth-it/`.

Last week: `lastWeekCount` counts purchases with `date` from `today - 6 days` to `today`, both included, that are not pending and not refunds.

Server records are in memory only (`Session` above). Nothing is written to disk. A restart ends bank connections. The browser handles that as described under the API client.

Fixed reason codes the server may send: `no-source`, `not-configured`, `link-token-failed`, `exchange-failed`, `remove-failed`, `rate-limited`, `bad-request`. The browser maps `rate-limited` and `bad-request` to the server-not-answering screen, and the other failures as the table below says.

## Error Handling

| What happens | Where it's caught | What the person sees |
|---|---|---|
| Plaid window closed, no error | `LinkLauncher` result | Screen 20 |
| Window closes with an error, script won't load, link token fails, exchange fails, sync fails other than not ready | Launcher, `reason` kinds, `status: "failed"` | Screen 21. Nothing is imported, and a retry opens a new window |
| Bank connected, not ready after 30 s of checks | `importMachine` | Screen 22. "Try again" checks the same connection, no new login |
| Ready, nothing in the last 7 days | `importMachine` | Screen 25 |
| Our server times out, fails, or answers in the wrong shape during setup or import | API client `unreachable` | Screen 26, with "Try again" only |
| `no-source` after a restart or expiry | API client | Sample: nothing. Bank: screen 07 with the notice |
| No keys and "Choose my bank" tapped | `bankAvailable` false | Notice on 07 |
| Sync changed while paging | `syncAll` | Silent restart, up to three times, then screen 21 |
| Replaced Item won't remove | Connection replace | Hidden. Kept on the retry list |
| Item already gone or token invalid at start over | `startOver` | Counted as removed |
| Start over fails at Plaid | Route returns `remove-failed` | Screen 19 message, button stays available, nothing cleared |
| Start over done on the server, browser can't clear | Client | Screen 19 message "We removed your bank connection, but couldn't clear this device. Try again." |
| `localStorage` unavailable | Setup record store | Works from memory, nothing shown |
| Bad config at start | `readConfig` | The server refuses to start with a safe message |

Every Plaid failure is reduced to `{ type, code }` on the server, logged as those two values only, and sent to the browser as a fixed reason code.

## Testing Strategy

Property tests use fast-check, at least 100 runs each, in Vitest. Each is tagged `Feature: getting-started, Property N`. Generators cover setup records, picks, purchases with dates and flags, Plaid transactions (including missing masks, long and digit-heavy names, odd confidence values and extra fields), paged sync batches, and event sequences for the import machine and the two-session server.

Example tests (React Testing Library) cover rendering, words, buttons, states, focus, live regions, reduced motion, and the banned-word, no-red and no-raw-error scans, plus an accessibility scan of each screen and Problem_Screen. Fake timers drive the 3-second checks, the 30-second slow limit and the 1.5-second sample hold.

Integration tests (Supertest) run the real `createApp` with `FakePlaid` and cover cookie attributes, cross-origin rejection, rate limits, idle expiry with a fake clock, `/api/config`, and the full bank flow.

Test support:

- `FakePlaid` implements `PlaidApi` and plays: success, a bank not ready for N checks, no purchases, only old purchases, a sync that fails partway, a sync that changes while paging, a pending purchase that posts with a new id, a repeated public token, failing token, exchange and removal calls, and an Item already gone.
- `FakeLauncher` plays success, closed early, closed with an error, and load failure.
- `noPlaidNetwork` wraps `fetch` and script loading and fails the test with a clear message on any request to a `plaid.com` host.
- Tests run with the environment cleared of `PLAID_*` and never read `.env`.
- `secretScan` generates random key, secret, access token, public token and link token values, runs flows, and searches every response body and header, cookie, captured log line, and the built browser code for them.

Smoke checks: `.env.example` names match `readConfig` and are blank, `.env` is ignored by git (`git check-ignore`), `npm start` works from a fresh clone with no `.env`, and the review spec's tests still pass. One manual check against real Plaid Sandbox (with the owner's keys, never in tests) covers the window, a slow first sync, and removal. Intro motion is checked by hand against the screens.

## Correctness Properties

### Property 1: Start screen follows the record

*For any* setup record and review state, `startScreen` returns 01 when the intro isn't done. Otherwise it returns the first of 05 (no values), 06 (no spending types), 07 (no source), 08 (import not done), 09 (first review not started), and the review spec's screen after that. It never returns an intro screen for a record whose intro is done.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 5.2**

### Property 2: Setup record round trip and robustness

*For any* setup record, `deserializeSetup(serializeSetup(rec))` equals `rec`. *For any* string or null, `deserializeSetup` returns a valid record without throwing, returns the empty record for anything damaged or of an unknown version, and never changes saved ratings. The serialized text has only the record's own keys.

**Validates: Requirements 1.7, 3.8, 3.9, 4.3, 4.7, 5.1, 5.4**

### Property 3: Picks respect their limits

*For any* sequence of toggles on values, the picked list never has more than five items, has no duplicates, and contains exactly the ids toggled an odd number of times among the accepted toggles. At five picks, a toggle of an unpicked id changes nothing. `canAdvance` is true exactly when at least one id is picked. For spending types there is no limit.

**Validates: Requirements 3.3, 3.4, 3.5, 3.6, 4.4**

### Property 4: Spending types drive the review

*For any* purchases, ratings and set of spending types, a review set from `selectReviewSet` contains only purchases whose category is in the set. With exactly one type, every member is of that type, and the set has `min(5, eligible count)` purchases.

**Validates: Requirements 4.8, 6.1**

### Property 5: Changing spending types keeps what was done

*For any* setup record, review state and new set of spending types, `applySpendingTypes` leaves every rating, the saved review ids, and the computed rate, total and category rows unchanged. A review started afterwards uses only the new types. If the first review hasn't started and an eligible purchase now exists, the result starts it.

**Validates: Requirements 6.5, 7.8, 7.9**

### Property 6: Source changes are gated

*For any* record, review state and flags, `canChangeSource` is true exactly when the first review has not started, or the connection is gone and no bank is offered. Start over is the other way and isn't covered by this function.

**Validates: Requirements 13.10**

### Property 7: Last week count

*For any* purchases and `today`, `lastWeekCount` equals the number of purchases dated from `today - 6` to `today` that are neither pending nor refunds, and the heading uses the singular exactly when the count is 1.

**Validates: Requirements 11.5, 11.11**

### Property 8: Import outcomes map to the right screen

*For any* sequence of import events, the machine's problem kind is `closed` only after a window exit with no error, `error` after any error exit, load failure, token or exchange reason, or `failed` check, `slow` only when checks have been `waiting` for 30 seconds or more and none was ready, `no-recent` only after a ready check with count 0, and `server-down` only after an unreachable result. A ready check with count at least 1 never gives a problem, and `done` is reached for a sample import no earlier than 1.5 seconds after it began.

**Validates: Requirements 11.3, 12.1, 12.2, 12.3, 12.4, 12.5**

### Property 9: No raw error text reaches the screen

*For any* error input (arbitrary strings for message, code, type, body and stack), the problem table output and every rendered screen model contain none of those input strings. Every problem kind has a forward button, and the server-not-answering screen never offers sample data.

**Validates: Requirements 12.6, 12.14, 12.16**

### Property 10: Retries keep ratings and picks

*For any* sequence of retry, switch-to-sample and connect-different-bank events, the saved ratings, review state and the setup record's values and spending types are unchanged.

**Validates: Requirements 13.9**

### Property 11: Category mapping follows the rules

*For any* Plaid transaction, `classify` equals a reference table built from `docs/plaid-category-rules.md`: income, transfers and credit card payments are skipped, no category or LOW or UNKNOWN confidence gives a null category, and every other primary and detailed category gives the app category the table names. Skipped transactions never reach the output.

**Validates: Requirements 17.5, 17.6, 17.7**

### Property 12: Plaid purchases come out masked

*For any* Plaid-shaped transaction, including extra, nested and wrongly typed fields, the output of `plaidToSource` then `maskPurchase` is null or an object whose keys are exactly the Approved_Fields. `account` is `"••"` plus the last two characters of the mask, or empty when there is none. `store` has no run of four or more digits and is at most 40 characters. `pending` and `isRefund` equal the source's pending flag and `amount < 0`. No output value contains a string found only in a non-approved input field.

**Validates: Requirements 9.5, 17.1, 17.2, 17.3, 17.4, 17.8, 17.9**

### Property 13: Sync reads everything before using any of it

*For any* list of updates split into any pages, `syncAll` returns the same combined result whatever the page sizes, and when a page fails partway the ledger and cursor are unchanged. After a mutation-during-paging error, the result equals the result of an uninterrupted sync.

**Validates: Requirements 10.8, 10.9**

### Property 14: The ledger never duplicates or orphans

*For any* sequence of Plaid update batches, applying a batch twice gives the same purchases and ids as applying it once. The result doesn't depend on how the same updates are split into batches. Every purchase appears once. A pending purchase that posts under a new transaction id keeps its opaque id, and a removed purchase is no longer listed.

**Validates: Requirements 13.4, 13.5, 13.6, 13.7**

### Property 15: One connection, exchanged once

*For any* sequence of link tokens, exchanges (including repeats of the same public token), replacements and removal failures, a session has at most one active Item at Plaid. Every replaced Item is either removed or on the retry list. A repeated public token gives the same result and no second Item, and the person sees no removal failure.

**Validates: Requirements 13.1, 13.2, 13.3, 13.8**

### Property 16: Start over is complete or retryable

*For any* session and any point at which a removal or later step fails, a successful start over leaves no session, no token and no active or retry-listed Item. Plaid removal is always attempted before the session is deleted. A failed start over leaves the session usable, and trying again finishes it. An Item reported as already gone counts as removed. Start over with no session succeeds.

**Validates: Requirements 14.4, 14.5, 14.6, 14.8**

### Property 17: Visitors never see each other

*For any* interleaving of operations by two sessions on the same server, each session's purchases, source and connection equal what they would be if it ran alone. Requests that carry another session's id, token or Item id in a body, query or header change nothing about whose data is used. An unknown or missing cookie gets no purchases.

**Validates: Requirements 16.2, 16.3, 16.4, 16.5, 16.10**

### Property 18: Secrets never leave the server

*For any* random key, secret, access token, public token and link token values, no response body or header, cookie, log line or built browser file contains the key, secret or access token, and no log line contains a public token, link token, request body, response body or store name. Failures return only fixed reason codes.

**Validates: Requirements 15.5, 15.6, 15.7, 15.8**

### Property 19: Configuration is safe

*For any* environment, blank values behave as unset. `bankAvailable` is true exactly when `DATA_SOURCE` is `plaid`. The server refuses to start for an unknown `DATA_SOURCE`, for `plaid` without a client ID or secret, or for a Plaid environment other than `sandbox`, and the message names the variable and contains no value of `PLAID_CLIENT_ID` or `PLAID_SECRET`. `/api/config` has exactly one key, `bankAvailable`.

**Validates: Requirements 8.5, 10.3, 15.3, 15.11, 20.1, 20.3, 20.5**

### Property 20: The sample path never touches Plaid

*For any* sequence of sample-path actions (choose sample, check import, fetch purchases) in a session with no connection, `FakePlaid` records zero calls. In a session that has a connection, choosing sample makes exactly one call, removing the Item, before the source becomes sample, and no later call is made.

**Validates: Requirements 9.3, 9.4**
