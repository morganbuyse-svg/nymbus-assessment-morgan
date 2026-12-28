# Design Document

## Overview

Connect with Plaid is mostly built and working. The owner has connected Plaid's test bank with the current code. This design therefore covers only what is different, and lists what stays.

**What stays** (see the table below): the Plaid calls, the paged sync, the routes, sessions and cookies, stable purchase ids, the Plaid window launcher, the import state machine, the problem-screen words, the no-source handling, and the fake Plaid and fake window.

**What is different**

1. **Screen 3.1** is rebuilt: shared `ProgressBar`, new words, new third point ("Disconnect anytime"), a new picture, the heading above the picture, and Back labelled "Back to step 2".
2. **Screens 3.2 to 3.6** get new drawings on `light-purple`. "Try sample data" becomes an outlined secondary button on 3.2, 3.3 and 3.4 (as in the pictures). 3.4 loses its Back button. 3.6 reuses 3.3's drawing.
3. **Screen 3.7 is new.** The server learns that a bank needs a fresh login, and the dashboard shows the existing `FreshLoginCard`. "Log in with Plaid" opens Plaid's window in update mode for the same connection.
4. **Screen 3.8 is rebuilt** on the shared `Sheet` with a shredder picture, and "Delete everything" now keeps the pause choice.
5. **Categories grow from 13 to 24.** Plaid's categories are sorted into the 11 new types, `LOAN_DISBURSEMENTS_*` is left out, and the sample data is recategorized.
6. **Screen numbers change** in code: `07` to `3.1`, `20` to `3.2`, `21` to `3.3`, `22` to `3.4`, `25` to `3.5`, `26` to `3.6`, `19` to `3.8`. `08` and `09` (4.1 and 4.2) are left to Reviews.
7. **Notices and docs:** the restart notice words change, `architecture.md` hosting changes, `.env.example` gains `TRUST_PROXY` and `HOSTED`, and Foundations R9.2.2 and R9.4 are reworded.
8. **The fake Plaid** plays six more cases.

### Key decisions

| Decision | Why |
|---|---|
| Reuse `POST /api/import/check` for the "does the bank need a login?" check. It gains a fourth status, `needs-login`. | It already runs a sync for the visitor's own connection and already returns fixed codes. A new route would repeat it. The first import maps `needs-login` to 3.3 (Requirement 7.16). The dashboard maps it to the card. |
| One new route: `POST /api/plaid/update-link-token`. | It must exist because the browser may not say which connection to use (Requirement 9.5). It takes no body and reads only the session found by the cookie. |
| After a successful update window, the browser calls `import/check` again. It never calls `/api/plaid/exchange`. | Update mode keeps the same access token (Requirement 9.7). A public token would only create a second connection and new ids. |
| `needsLogin` lives on `session.connection` on the server, set by the check and cleared by a good check. The browser keeps only a copy while the dashboard is open. | The server is the single source of truth, and a restart ends connections anyway. |
| The category mapping is a lookup table of Plaid detailed categories, checked first, then the existing rules. | Each row of the owner's table becomes one table entry and one test. Everything not in the table falls through to today's rules, so nothing else changes (Requirement 5.8). |
| `LOAN_DISBURSEMENTS` is a fourth "left out" kind. | Plaid's v2 list adds it and today's code would show it as an uncategorized purchase. Suggested by the details file, so listed for the owner. |
| `clearDeviceData` removes every `worth-it/` key, clears the in-memory copies, then saves a new empty setup record that keeps only `motionPaused`. | The pause choice is not a key of its own. It is a field of the record stored under `worth-it/setup`, so it survives only if the record is rewritten. Welcome R8.6 says it survives. Today it is removed with the rest. Checked against `src/setup/record.ts`: `SETUP_KEY` is `worth-it/setup`, and `saveSetup` also keeps a memory copy. |
| After a check says purchases are ready, the dashboard reloads them quietly through a new `refresh()` on `usePurchases`. `ready` and `waiting` both mean logged in. | Requirement 9.13 and 9.14. `usePurchases` only has a loading mode today, which would flash the loading screen over the dashboard. `refresh()` never changes `status`, and leaves the current purchases alone if it fails. |
| 3.8 is the shared `Sheet`, extended with an optional picture slot if it cannot hold the shredder. | Details file part 3. One shared sheet, no copy. |
| The old `Screen19` runs its steps through a small pure runner (`deleteRunner`). | The order and the two failure messages are one rule that can be property-tested without React. |
| The 3.7 card is mounted in the existing `Dashboard.tsx` above the switch, with a hook (`useFreshLogin`) beside it. | The Dashboard spec builds the rest of the page. This spec only guarantees the card and its behavior. |

### Already built, kept as is

| Part | File |
|---|---|
| Plaid calls (Sandbox only, no SDK) | `server/plaid/api.ts` |
| Paged sync that restarts if data changes | `server/plaid/sync.ts` |
| Routes `/api/config`, `/api/source/sample`, `/api/plaid/link-token`, `/api/plaid/exchange`, `/api/import/check`, `/api/purchases`, `/api/start-over` | `server/app.ts` |
| Sessions, cookie, limits, 24-hour sweep, item removal | `server/session.ts` |
| Stable purchase ids | `server/ledger.ts` |
| Plaid window launcher | `src/plaid/launcher.ts` |
| Problem-screen choice and "Try again" | `src/setup/importMachine.ts`, `importRunner.ts` |
| Problem-screen words and buttons | `src/setup/problems.ts` |
| Server forgot the visitor | `src/setup/noSource.ts` |
| Fake Plaid and fake window | `tests/support/fakePlaid.ts`, `fakeLauncher.ts` |

## Architecture

```mermaid
flowchart LR
    S31[3.1 Connect] -->|Choose my bank| W[Plaid window]
    W -->|closed, no error| S32[3.2]
    W -->|error or cannot load| S33[3.3]
    W -->|success| X[exchange, once]
    X -->|fails| S33
    X --> I[4.1 Import, check every 3 s]
    I -->|30 s not ready| S34[3.4]
    I -->|ready, 0 this week| S35[3.5]
    I -->|needs-login| S33
    I -->|server silent 15 s| S36[3.6]
    I -->|ready| R[4.2]
    S31 -->|Try sample data| I
    S34 -->|Try again: check same connection| I
    S35 -->|Try again| I
    S35 -->|Connect a different bank| W
    S32 -->|Try again| W
    S33 -->|Try again| W
    S36 -->|Try again: repeat failed step| I
```

The fresh-login path, on the dashboard:

```mermaid
stateDiagram-v2
    [*] --> Quiet: dashboard opens, Source is Bank
    Quiet --> Quiet: check says ok (ready: quiet reload) or unknown
    Quiet --> Card: check says needs-login
    Card --> Opening: Log in with Plaid
    Opening --> Card: window closed or failed
    Opening --> Rechecking: window success (no exchange)
    Rechecking --> Quiet: check says ok (ready: quiet reload, waiting: nothing to load yet)
    Rechecking --> Card: check says needs-login
    Card --> Card: second tap while Opening is ignored
```

The delete path, in order:

```mermaid
sequenceDiagram
    participant B as Browser (3.8)
    participant S as Server
    participant P as Plaid
    B->>S: POST /api/start-over
    S->>P: remove item (already gone counts as done)
    S->>S: delete session and cookie
    S-->>B: ok
    B->>B: remove every worth-it/ key, clear in-memory copies
    B->>B: save a new empty setup record keeping only motionPaused
    B->>B: show 1.1
```

If the server step fails the sheet stays open with the first message. If only the browser step fails it stays open with the second.

## Components and interfaces

### Server

**`server/plaid/classify.ts`** (and its copy in `scripts/plaid-sandbox-explore.mjs`)

```ts
export type Classification =
  | { kind: "skip"; leftOut: "income" | "transfer" | "credit card payment" | "loan disbursement" }
  | { kind: "purchase"; category: string | null; why?: string };

/** Plaid detailed category to app category. Checked after the skip rules, before the group rules. */
export const DETAILED_RULES: Readonly<Record<string, string>>;
```

Order inside `classify`: no category or LOW or UNKNOWN confidence (empty category) → income → transfers → `LOAN_DISBURSEMENTS` → credit card payment → `DETAILED_RULES` → `PERSONAL_CARE_*` (`personal-care`) → `HOME_IMPROVEMENT_*` (`home-goods`) → the existing group rules.

`DETAILED_RULES`:

| Plaid detailed category | App id |
|---|---|
| `FOOD_AND_DRINK_FAST_FOOD`, `FOOD_AND_DRINK_VENDING_MACHINES` | `fast-food` |
| `GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES` | `clothes` |
| `GENERAL_MERCHANDISE_ELECTRONICS` | `electronics` |
| `GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS` | `books` |
| `ENTERTAINMENT_VIDEO_GAMES` | `games` |
| `PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS`, `GENERAL_MERCHANDISE_SPORTING_GOODS` | `fitness` |
| `TRANSPORTATION_GAS`, `TRANSPORTATION_PARKING`, `TRANSPORTATION_TOLLS` | `gas-and-parking` |
| `GENERAL_MERCHANDISE_PET_SUPPLIES`, `MEDICAL_VETERINARY_SERVICES` | `pets` |
| `GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES`, `GOVERNMENT_AND_NON_PROFIT_DONATIONS` | `gifts` |

**`shared/categories.ts`**: `CATEGORY_IDS` holds the 24 spending-type ids, `everything-else` being one of them. Onboarding may have added them already. If so, this spec only adds a test that the list equals the classifier's possible outputs.

**`server/plaid/api.ts`**: `createLinkToken(userRef, update?: { accessToken: string })`. With `update`, the request body has `access_token` and no `products`. Without it, nothing changes. The request never has `days_requested`.

**`server/session.ts`**: `Session.connection` becomes `{ accessToken; cursor; needsLogin: boolean }`. A new connection starts with `needsLogin: false`.

**`server/app.ts`**

| Route | Change |
|---|---|
| `POST /api/import/check` | A `PlaidError` with code `ITEM_LOGIN_REQUIRED` sets `connection.needsLogin = true` and answers `{ status: "needs-login" }`. A good sync clears the flag. Other failures still answer `{ status: "failed" }`. |
| `POST /api/plaid/update-link-token` (new) | 404 `not-configured` when no bank is offered. 409 `no-source` when there is no session, no bank source or no connection. Otherwise calls `createLinkToken(session.userRef, { accessToken })` and answers `{ linkToken }`. 502 `link-token-failed` on failure. Same link-token limiter. No body is read. |

No other route changes. The error, log and masking rules in Foundations apply to the new route unchanged.

### Browser

**`src/api/client.ts`**: `ImportCheck` gains `{ status: "needs-login" }` and its parser. New `updateLinkToken(signal?)`. `REASON_CODES` is unchanged, because the update route reuses `not-configured`, `no-source` and `link-token-failed`.

**`src/setup/importMachine.ts`**: an import check answer of `needs-login` is the same event as `failed`, so the machine shows 3.3.

**`src/setup/freshLogin.ts`** (new, pure)

```ts
export type FreshLoginState = { card: boolean; opening: boolean };
export type FreshLoginEvent =
  | { type: "checked"; status: "ok" | "needs-login" | "unknown" }
  | { type: "login-start" }
  | { type: "login-closed" }
  | { type: "login-failed" }
  | { type: "login-success" };      // the next event is a "checked"
export function freshLogin(state: FreshLoginState, event: FreshLoginEvent): FreshLoginState;
/** Turns an `import/check` answer into a check status: ready and waiting are "ok", needs-login stays, failed is "unknown". */
export function checkStatus(answer: ImportCheck): "ok" | "needs-login" | "unknown";
```

**`src/data/usePurchases.ts`**: gains `refresh()`. It calls `getPurchases` without setting `status` to `loading`, replaces `purchases` on success, and on failure changes nothing. A `no-source` answer on a refresh is ignored here, because the next normal load handles it.

**`src/screens/useFreshLogin.ts`** (new). Runs `importCheck` once when the dashboard opens with Source Bank, maps the answer with `checkStatus`, feeds the reducer, and calls `refresh()` when the answer is `ready`. It runs the login: `updateLinkToken()` → `launcher.open(token)` → on success `importCheck()` again, then the same mapping and refresh. It never calls `exchange`. A second tap while `opening` does nothing. **`App.tsx`** passes `refresh` to it. **`Dashboard.tsx`** renders `<FreshLoginCard onLogin>` above the switch while `card` is true.

**`src/screens/setup/Screen3_1.tsx`** (replaces `Screen07.tsx`): `MenuRow` with Back ("Back to step 2") and `ProgressBar` ("3 of 3"), heading, text, the picture with the three-point list, `PrimaryButton`, `TertiaryButton`, and one notice (no keys). There is no notice after a server restart. `ConnectPicture.tsx` draws the bank and four cards.

**`src/screens/setup/ProblemScreen.tsx`**: gets the five new drawings (`ProblemPictures.tsx`) and uses `SecondaryButton` for "Try sample data" on 3.2 to 3.4. `problems.ts` changes only the button `style` of `try-sample` for those three kinds, and 3.4's `back` flag.

**`src/setup/noSource.ts`**: only `resolveNoSource` remains. The restart notice and the `showSample` rule are gone, so 3.1 is the normal screen after a restart. In `App.tsx`, when the person connects (`exchange-ok`) or chooses sample data while no source is set and ratings exist, the shell dispatches the review action `startOver` and holds the First review back until 4.2.

**`src/screens/setup/DeleteSheet.tsx`** (replaces `Screen19.tsx`): the shared `Sheet`, the shredder picture, the two messages, and `deleteRunner`.

```ts
// src/setup/deleteRunner.ts (pure)
export type DeleteStep = () => Promise<boolean>;
export type DeleteOutcome =
  | { kind: "done" }
  | { kind: "server-failed" }     // "We couldn't delete everything..."
  | { kind: "device-failed" };    // "We removed your bank connection..."
export function runDelete(steps: { server: DeleteStep; device: () => boolean }): Promise<DeleteOutcome>;
```

`clearDeviceData` (kept in the same file as before, now in `src/setup/clearDevice.ts`) reads the current `motionPaused` with `loadSetup()`, removes every `worth-it/` key (the setup record, the review state and any other), calls `clearSetupMemory()` and, where Onboarding has added them, `clearVisitPicks()` and `clearArrival()`, and then calls `saveSetup({ ...emptySetup(), motionPaused })`. If removing a key throws, the runner reports `device-failed`. `SETUP_KEY` is imported from `record.ts`, so there is one name for it.

### Tests and tools

- `tests/support/fakePlaid.ts`: new scripted behaviors `loginRequired(n)`, `loginFixed`, plus transaction helpers for each new type and a `LOAN_DISBURSEMENTS_*` row. The update link token is recorded as a call with `update: true`.
- `tests/support/fakeLauncher.ts`: `closeEarly` for the update window. Success returns a public token the app must ignore.
- `scripts/visual-check.mjs`: adds 3.1 to 3.5, the 3.7 card and the 3.8 sheet.

## Data models

```ts
// Server session connection, in memory only
type Connection = { accessToken: string; cursor: string | null; needsLogin: boolean };

// /api/import/check
type ImportCheck =
  | { status: "waiting" } | { status: "failed" } | { status: "needs-login" }
  | { status: "ready"; lastWeekCount: number };

// /api/plaid/update-link-token  ->  { linkToken: string }   (or { reason })
```

The Setup_Record is unchanged. The Approved_Fields are unchanged. `category` can now be any of the 24 ids.

## Error handling

| Where | What happens | What the person sees |
|---|---|---|
| Plaid says `ITEM_LOGIN_REQUIRED` | Flag set, fixed code `needs-login`, Plaid's error is not passed on | First import: 3.3. Dashboard: the 3.7 card |
| Update link token fails | Fixed code `link-token-failed` | The card stays. No problem screen |
| Update window closed or fails | Nothing changes on the server | The card stays |
| Update succeeds but the recheck still says `needs-login` | Flag stays | The card stays |
| Delete: server step fails | Session kept, tokens that failed stay on the retry list | 3.8 stays with "We couldn't delete everything. Your data is still here, and nothing was lost. Try again." |
| Delete: browser step fails | Server work is done | 3.8 stays with "We removed your bank connection, but couldn't clear this device. Try again." |
| Unknown Plaid category | Empty category | The purchase shows as needing a category, as today |
| Raw error text anywhere | Never rendered. Screens read only fixed tables | Plain words from the tables |

## Testing strategy

Property tests use fast-check with at least 100 runs, on the repo's existing vitest setup. Everything else is an example test with the fake Plaid and fake window. Visual and layout checks use `npm run visual` and the existing token and layout tests. Nothing calls Plaid and nothing reads `.env`.

### Edge cases and the test for each

| Case | Test |
|---|---|
| Window closed early | Flow: fake launcher `closed` shows 3.2 with its words. "Try again" opens a new window. No purchases saved |
| Connection fails (error on close, window cannot load, link token fails, exchange fails) | Flow: four examples, each shows 3.3. A message containing raw error text never appears (P8) |
| Bank slow | Flow: fake bank not ready for N checks, with fake timers: 3.4 after 30 s. "Try again" calls `import/check` and not link-token or exchange |
| No purchases this week | Flow: fake bank with only old purchases shows 3.5. Three buttons behave as written. Local-date boundary example |
| Needs a fresh login | Server: check answers `needs-login`, flag set, no Plaid text in the body. Dashboard: card shows, update token has `update: true` and no products, success rechecks without exchange, ratings and ids unchanged. Closed early keeps the card |
| Server silent for 15 s, fails, or bad shape | Flow with fake timers and a bad body: 3.6 with only "Try again". Repeat runs the step that failed. Picks saved |
| No Plaid keys | `/api/config` says false. 3.1 shows the notice and focus moves to "Try sample data" |
| Server restarts | `resolveNoSource` for bank and for sample (P11), the normal 3.1 after a restart, the fresh start on connecting again, and a server-restart integration test |
| Connect a different bank | Server: new connection replaces the old one, which is removed at Plaid |
| Try sample data after a bank | Server: removal is called before the source becomes sample |
| Fresh login works, or the check on open finds new purchases | Dashboard: the check answers `ready`, `getPurchases` runs again, the new purchases appear, and the loading screen never shows. `waiting` removes the card and loads nothing. A failed reload keeps the current purchases |
| Pending purchase posts with a new id | Existing id-continuity property tests stay in the suite |
| Delete during a finishing connection | Existing late-result tests stay, plus one for the delete sheet |
| Two visitors | P12 across every route this spec adds or changes |
| Sample data without keys or bank | Existing sample-path tests |

### Covered by existing property tests (kept, not restated)

Sync paging and restart on mutation (Requirement 2.6), no duplicates and stable ids (8.4, 8.5), exchange once (8.6), the two-digit account mask (12.2), fixed reason codes and log contents (12.3). Each stays in the suite.

## Correctness Properties

*A property is a statement that holds for every valid input. Each one below has one property test, and the tests run at least 100 times.*

### Property 1: Every row of the new-type table maps to its type

*For any* Plaid transaction whose detailed category is in the table and whose confidence is not LOW or UNKNOWN, `classify` returns a purchase with the table's app id, whatever its primary category or other fields. This includes every `PERSONAL_CARE_*` category not named elsewhere (`personal-care`) and every `HOME_IMPROVEMENT_*` category (`home-goods`).

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7**

### Property 2: Everything outside the table keeps its old category

*For any* Plaid transaction whose detailed category is not in the table, is not `PERSONAL_CARE_*` or `HOME_IMPROVEMENT_*`, and is not left out, `classify` equals the stored copy of the pre-change classifier (a metamorphic check against a frozen reference).

**Validates: Requirements 5.8**

### Property 3: Low confidence always means no category

*For any* Plaid transaction with confidence LOW or UNKNOWN, or with no primary category, `classify` returns a purchase with an empty category, whatever its category would otherwise be, including income, transfers and loan disbursements.

**Validates: Requirements 5.9, 6.3**

### Property 4: Left-out money is never sent

*For any* Plaid transaction with confidence not LOW or UNKNOWN whose primary category is `INCOME`, `TRANSFER_IN`, `TRANSFER_OUT` or `LOAN_DISBURSEMENTS`, or whose detailed category is `LOAN_PAYMENTS_CREDIT_CARD_PAYMENT`, `classify` returns a skip, and the adapter's output has no purchase for it.

**Validates: Requirements 6.1, 6.2**

### Property 5: The Masking_Gate keeps the 24 app ids and blanks the rest

*For any* string, the Masking_Gate keeps it as `category` if and only if it is one of the 24 spending-type ids (`everything-else` is one of them), and otherwise sends an empty category.

**Validates: Requirements 5.10**

### Property 6: The sample file agrees with the mapping, and the three copies agree

*For any* purchase in `data/sample-transactions.json` that already has a `category`, that `category` equals what `classify` gives for its `plaidCategory`. The 14 rows with no category stay empty, even though they have a `plaidCategory`. *For any* generated transaction, `classify.ts` and the copy in `scripts/plaid-sandbox-explore.mjs` give the same result. No sample row has `games` as its category, and every other new type has at least one row.

**Validates: Requirements 5.11, 5.12, 5.13, 5.14**

### Property 7: A bank needs a fresh login exactly until a good check says otherwise

*For any* sequence of events (check ok, check needs-login, check unknown, login start, login closed, login failed, login success), the state shows the card exactly when the last check was `needs-login`, no later check was `ok`, and an `unknown` check changes nothing. *For any* `import/check` answer, `checkStatus` gives `ok` for `ready` and for `waiting`, `needs-login` for `needs-login`, and `unknown` for `failed`. A login that is closed, fails, or is taken while one is already opening never removes the card and never shows a problem screen. A login success never causes an exchange. Purchase ids and ratings in the model are the same before and after every sequence.

**Validates: Requirements 9.3, 9.7, 9.8, 9.9, 9.10, 9.11, 9.14**

### Property 8: No screen ever shows raw error text

*For any* error message, code, response body or stack text from Plaid or the Server, and any problem kind, the text rendered by a problem screen equals the fixed table text for that kind and contains none of the generated text.

**Validates: Requirements 7.17**

### Property 9: Deleting runs in order, stops at the first failure and says the right thing

*For any* choice of which step fails (none, the server step, or the browser step), `runDelete` returns `done` only when both succeed, returns `server-failed` without running the browser step when the server step fails, and returns `device-failed` when only the browser step fails. For any number of taps while it runs, the server step runs once.

**Validates: Requirements 10.4, 10.6, 10.7, 10.8**

### Property 10: Clearing the device keeps only the pause choice

*For any* set of browser storage keys and any stored setup record (valid, damaged or missing), after `clearDeviceData` the only `worth-it/` key is `worth-it/setup`, and it holds the empty record with `motionPaused` equal to the value loaded before (false when the record was damaged or missing). Every key with another prefix is unchanged, and the in-memory copies are empty or equal to that new record.

**Validates: Requirements 10.9, 10.10**

### Property 11: A forgotten bank connection keeps picks and ratings

*For any* Setup_Record, `resolveNoSource` for a Sample source returns `resume-sample` with nothing else changed, and for a Bank source or no source returns a record with the same picks, values, intro flag, pause choice and review progress, a null source, and `importDone` false. The notice is the fixed text, and "Try sample data" is hidden only when the first review has started and a bank is offered.

**Validates: Requirements 11.1, 11.2, 11.3, 11.4**

### Property 12: One visitor's actions never change another visitor's data

*For any* interleaving of operations by two Visitor_Sessions across every route this spec adds or changes (link token, update link token, exchange, import check, purchases, sample, start over), the data one visitor can read and the Connection, flag and purchases the Server holds for them are the same as if the other visitor had done nothing. A request body, query or header naming another connection is ignored.

**Validates: Requirements 9.5, 13.2, 13.3**

## Requirement coverage

| Requirement | Covered by |
|---|---|
| 1 | Connect screen render and a11y tests, visual check, no-script-before-tap test |
| 2 | Existing server tests, request-body examples for products and `days_requested`, flow tests |
| 3 | Config and notice examples |
| 4 | Sample flow and ordering examples |
| 5 | Properties 1 to 6, one example per table row |
| 6 | Properties 3 and 4 |
| 7 | Edge-case table, Property 8, problem-screen render tests, visual check |
| 8 | Existing session, ledger and exchange tests, retry flow test |
| 9 | Property 7, server examples, dashboard card render test (including the quiet reload), visual check of the card |
| 10 | Properties 9 and 10, sheet render tests, visual check of the sheet |
| 11 | Property 11, restart integration tests (no notice, ratings cleared on connecting again or sample) |
| 12 | Existing secret-scan, mask and log tests, extended to the new route |
| 13 | Property 12, config example, text checks for `architecture.md` and `.env.example` |
| 14 | The fake Plaid's own tests for each case in Requirement 14.1, and the edge-case table above |
| 15 | `npm run visual`, `noLiterals`, `layout.test.tsx`, a11y and reduced-motion tests |
