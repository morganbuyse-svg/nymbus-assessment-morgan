# Design Document

## Overview

This feature sets up Worth It from nothing: the app, a small Node server with `/api/purchases` and the masking gate, the review flow (screens 10, 24, 11) and the dashboard (screens 12, 13). It runs from a fresh clone on sample data with one command, `npm start`, and no keys.

Key decisions:

- **All rules live in a pure TypeScript domain layer** with no React and no browser APIs: selecting a review set, classifying a drag, recording and undoing ratings, computing stats, and building copy. React components only render domain output and send actions. This makes the rules property-testable.
- **One reducer owns all review state.** Every input (swipe, button, arrow key, undo, Back) becomes the same action, so each input path gives the same result.
- **State is saved to `localStorage` after every action** and restored on start. The server stores nothing.
- **Ratings are keyed by the stable purchase `id`** from `/api/purchases`, so a purchase keeps its rating if its source ID changes.
- **Stats are always recomputed from ratings**, never stored, so editing a rating on the dashboard cannot leave a stale number.
- **The tab bar is not rendered** in this feature, because the Spending and All tabs don't exist yet.
- **Reuse `design-reference/helpers.js`** (`ratingFromDrag`, `shapeTransform`, `gaugePiece`, `categoryShape`, `tint`) ported to TypeScript with the same numbers. Tokens come from `design-reference/tokens.css`.
- **Stack:** React, Vite and TypeScript, as set in the architecture rules. The server is Express on Node 20 or later, also in TypeScript. Tests use Vitest, React Testing Library and fast-check.
- **One package, one server.** The repo root holds one `package.json`. In production the server serves the built screens from `dist/` and the `/api` routes from the same address. In development, Vite serves the screens and proxies `/api` to the server.
- **The masking gate is an allow-list.** It builds each output object field by field from the approved list, so a field it has never seen cannot get through.
- **Missing purchases count as gone through everywhere.** One helper, `progress`, decides what is done in a review, and every screen and stat uses it.
- **Layout:** one app frame, full width up to 430px with 20px side margins, and a centered 430px column on anything wider.

## Architecture

```mermaid
flowchart LR
  File[data/sample-transactions.json] --> Src[sampleSource]
  Src --> Gate[maskPurchase]
  Gate --> API["/api/purchases"]
  API --> Load[usePurchases]
  Load --> Sel[selectReviewSet]
  Store[(localStorage)] <--> Red[reviewReducer]
  Sel --> Red
  Red --> Stats[computeStats]
  Red --> Route[currentScreen]
  Route --> RS[ReviewScreen]
  Route --> NJ[NiceJobScreen]
  Route --> DB[Dashboard]
  Stats --> DB
  Stats --> NJ
  RS -->|actions| Red
  DB -->|actions| Red
```

Screen flow:

```mermaid
stateDiagram-v2
  [*] --> Review: no First_Review done
  Review --> NiceJob: last card gone through (first review)
  NiceJob --> Review: Back (last rating removed)
  NiceJob --> Dashboard: See my dashboard
  Review --> Dashboard: last card (later review)
  Review --> Dashboard: Back (later review)
  Dashboard --> Review: Review 5 more / Continue review
```

`currentScreen(state)` is a pure function, so reopening the app lands on the right screen. It takes the eligible purchase count: with none and the first review pending, it returns `dashboard` in its empty state.

Repo layout:

```
package.json         npm start, npm run dev, npm test, npm run build
scripts/start.mjs    installs if node_modules is missing, builds, starts the server (Node built-ins only)
server/              index.ts (Express app), sources/sample.ts, mask.ts
src/                 main.tsx, App.tsx, domain/, screens/, styles/ (imports design-reference/tokens.css)
data/                sample-transactions.json (unchanged location)
```

## Components and Interfaces

Server (`server/`):

```ts
interface DataSource { list(): Promise<unknown[]> }       // raw purchases, any shape
sampleSource(path = "data/sample-transactions.json"): DataSource
pickSource(env: NodeJS.ProcessEnv): DataSource            // DATA_SOURCE unset or "sample"; anything else throws with a safe message
maskPurchase(raw: unknown): Purchase | null               // allow-list; null when a required value is missing or the wrong type
createApp(source: DataSource): Express                    // GET /api/purchases -> { purchases }, static dist/, SPA fallback
```

`maskPurchase` reads, from the sample shape: `id` (kept, since the sample ids are already opaque and stable), `store`, `amount`, `date`, `category`, `status === "pending"`, and `accountMask` or `account.mask`. It outputs `account` as `"••" + last two digits`, `isRefund` as `amount < 0`, and `needsCategory` as `category` empty. A Plaid data source added later must supply its own opaque, stable `id`. The server logs only the request path, status and purchase count.

Domain layer (`src/domain/`):

```ts
type Rating = "worth-it" | "not-worth-it" | "left-out";
type Purchase = { id: string; store: string; amount: number; date: string; category: string | null;
  isRefund: boolean; needsCategory: boolean; pending: boolean; account: string };

selectReviewSet(purchases: Purchase[], ratings: Ratings, discretionary: Set<string>, kind: "first" | "later", limit = 5): string[];
// first: newest purchase from each category, top five by recency, then fill with next most recent. later: plain recency.
classifyDrag(dx: number, dy: number): Rating | null;      // 80px sideways, 90px down and longer than sideways
reviewReducer(state: ReviewState, action: Action): ReviewState;
progress(review, purchases, ratings): { done: string[]; current: string | null; complete: boolean };  // missing ids count as done
currentScreen(state: ReviewState, purchases: Purchase[]): "review" | "nice-job" | "dashboard";
computeStats(purchases: Purchase[], ratings: Ratings): Stats;
gaugeOrder(purchases: Purchase[], ratings: Ratings): string[];  // ids
niceJobCopy(stats: Stats, reviewedCount: number): { badge: string; heading: string };
totalCopy(stats: Stats): { amount: string | null; text: string };  // null amount when nothing rated worth it
sliderLabel(p: Purchase, r: Rating): string;
serialize(state): string; deserialize(text: string): ReviewState;
```

Actions: `rate(rating)`, `undo`, `back`, `startReview`, `continueReview`, `changeRating(id, rating)`, `finishNiceJob`.

React components (`src/screens/`): `AppFrame` (layout), `LoadState` (loading and failure), `ReviewScreen`, `ReviewCard`, `ProgressSteps`, `RatingButtons`, `ShredMask` and clippings, `NiceJobScreen`, `Dashboard`, `Gauge`, `PurchaseDetails`, `CategoryRows`. Each takes domain output as props.

`usePurchases()` returns `{ status: "loading" | "ready" | "failed", purchases, retry }`. It aborts after 10 seconds and checks the response shape before using it.

Input handling: pointer events drive the drag and call `classifyDrag` on release. While the review screen is mounted, a `keydown` listener on `window` maps the right, left and down arrows, so they work without clicking first. It ignores keys with a modifier held, keys while a sheet is open, and repeats while a card is leaving. On open, focus moves to the current card. The three buttons and the keys dispatch the same `rate` action. A polite `aria-live` region announces each rating and undo. After each card change, focus moves to the new card.

Reduced motion: components read `prefers-reduced-motion`. When on, the card swap, shredder, confetti, gauge sweep and bar growth are skipped and the finished state shows.

## Data Models

```ts
type ReviewState = {
  firstReviewDone: boolean;
  ratings: Record<string, Rating>;       // keyed by stable purchase id
  review: { ids: string[]; kind: "first" | "later"; cursor: number } | null;  // ids saved at start
  selectedId: string | null;             // purchase open in details; null when closed
};
```

`localStorage` key `worth-it/review` holds `JSON.stringify` of this shape plus a `version: 1` field. A parse failure or an unknown version resets to an empty state. The reducer is the only writer.

Definitions used by `computeStats`:

- Rated purchases are those whose rating is `worth-it` or `not-worth-it`.
- `rate = round(worthItAmount / ratedAmount * 100)`, defined only when at least one is rated. It is shown only when the rated count is five or more.
- `total = round(worthItAmount)` to the nearest dollar, half up.
- Category row percent is the same ratio within one category, in whole percent.
- The gauge order is worth-it pieces largest first, then not-worth-it pieces largest first. Piece widths are each amount divided by the rated amount.

Copy rules:

- Worth it count ≥ 1: badge "N purchase(s) worth it to you", heading "Nice job! $X went to things you value."
- No worth it, including all left out: badge "N purchase(s) reviewed" with N the review size, heading "Nice job! You're getting clear on what's worth it to you."
- Singular when N is 1.
- Total card: "$X you'd happily spend again" when anything is worth it. When something is rated but nothing is worth it: "Nothing felt worth it this time, and that's useful to know." with no number.
- Loading: "Getting your purchases". Failure: "We couldn't load your purchases. Your ratings are safe." with "Try again".
- `dining` displays as "Dining out".

## Error Handling

- **`/api/purchases` fails, times out or returns the wrong shape:** show the failure state with "Try again". Saved ratings are not touched. The review never starts from a failed load.
- **No eligible purchases when the first review would start:** open the dashboard with the message "There's nothing to review yet." in place of the gauge, total and category rows, with the review button disabled and no nice job screen. The first review stays pending, so it starts as soon as eligible purchases exist.
- **Corrupt or unknown saved state:** discard it and start clean, without an error screen.
- **Saved review ids that no longer exist in the purchase list:** `progress` counts them as done, so the review can always finish. They are not drawn as cards and are left out of every stat, since their amounts are unknown.
- **`localStorage` unavailable or full:** keep working from memory and show nothing alarming.
- **Unknown fields** from the API are ignored. The client reads only approved fields.
- **Bad source rows:** the masking gate drops the row and the server counts it in its log line, without the row's content.
- **Unsupported `DATA_SOURCE`:** the server stops at start with a message naming the value and `sample`.

## Testing Strategy

Property-based tests use fast-check with at least 100 runs each, in Vitest. Each test is tagged `Feature: review-and-dashboard, Property N`. Generators produce purchases with random dates (including ties), amounts (positive, with cents), categories (discretionary, other, none), pending and refund flags, and random rating maps.

Example tests (React Testing Library and Vitest) cover rendering and copy:

- Review screen text, tag, progress steps, card contents, no Skip, no tab bar, category tag not a button, button order and sizes, spoken labels, live region, focus after change.
- Keyboard and button paths dispatch the same action as a swipe.
- Nice job copy and Back, Dashboard order, `aria-expanded`, Escape, previous and next, "Mark worth it" updating figures.
- Reduced motion: finished states, no animation classes.
- Banned words ("wasted", "bad") scan over all copy strings. No red in rating colors. Contrast of rating colors checked with `contrast` from the design helpers, plus an automated accessibility scan of each screen.

Smoke and integration:

- The masking gate test feeds messy Plaid-shaped rows (account IDs, full account numbers, locations, raw categories, tokens, unknown and nested fields, wrong types) and checks the output keys and values.
- A Supertest check starts `createApp(sampleSource())` with an empty environment and checks `/api/purchases` returns only approved fields, that `/` serves the screens, and that the log has no store names.
- `npm start` is checked once by hand from a fresh clone.
- Loading and failure: a mocked fetch that hangs, fails and returns bad JSON, then "Try again".
- Layout: viewport widths 320, 390, 430 and 1280 checked for no sideways scroll and the centered column.

Animation (card exit, shredder, confetti, gauge sweep, bar growth) is checked by hand against the screens, not by automated tests.

## Correctness Properties

### Property 1: Review set selection

*For any* list of purchases and any rating map, every member of a selected review set is a non-pending, non-refund, categorized purchase in a discretionary category with no rating, and the set is ordered newest first with same-date ties in input order. Its length is `min(5, eligible count)`.

For a first review, the set has as many distinct categories as possible, up to five. Its members are chosen as the newest eligible purchase of each category, the five categories with the most recent such purchases, and any remaining places are filled with the next most recent eligible purchases not already chosen. For a later review, the members are the most recent eligible purchases.

**Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 10.8, 13.2, 13.3**

### Property 2: Drag classification

*For any* drag distances `dx` and `dy`, `classifyDrag` returns `left-out` when `dy > 90` and `dy > |dx|`, otherwise `worth-it` when `dx > 80`, otherwise `not-worth-it` when `dx < -80`, otherwise no rating. A drag of 80px or less sideways and 90px or less down returns no rating.

**Validates: Requirements 3.1, 3.2, 3.3, 5.2**

### Property 3: Ratings are per purchase

*For any* state and any `rate` or `changeRating` action on one purchase id, only that id's entry in the rating map changes. Entries for every other id, including other purchases from the same store, are unchanged. A rating stays attached to its `id` when every other field of the purchase changes.

**Validates: Requirements 5.4, 7.7**

### Property 4: Left-out purchases are excluded from stats

*For any* purchases and ratings, setting any purchase's rating to `left-out` instead of unrated leaves the rate, total, rated count, gauge order and every category row unchanged.

**Validates: Requirements 5.5, 10.2**

### Property 5: Screen routing follows state

*For any* reachable state, `currentScreen` returns `dashboard` only when the first review is done, or when no eligible purchases exist and the first review is pending. It returns `nice-job` only when the first review's last card has just been gone through and the person hasn't left that screen. A review is complete exactly when every id in its saved set has any rating, including left-out, or is missing from the purchase list. A later review's completion returns `dashboard` and never `nice-job`. The nice job screen is reached once. A first review that is unfinished always routes to `review`.

**Validates: Requirements 5.6, 7.6, 7.10, 8.1, 8.10, 9.1, 9.2, 9.3, 9.4, 9.6, 13.8**

### Property 6: Undo round trip

*For any* state with at least one rating in the current review, applying `rate` then `undo` returns the earlier state. Applying `undo` once per rating returns the state at the start of the review, with the cursor at the first card. `back` from the nice job screen gives the same state as `undo`. When the current review has no ratings, `undo` is unavailable.

**Validates: Requirements 6.2, 6.3, 6.4, 6.5, 8.9**

### Property 7: Saved state round trip

*For any* reachable state, `deserialize(serialize(state))` equals the state. After restoring, the current card is the first id in the saved review set that has no rating, and the progress count equals the number of ids with any rating. The saved set does not change when the purchase list changes.

**Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5**

### Property 8: Stats match a reference model

*For any* purchases and ratings, `computeStats` equals a straightforward reference model: rate is the worth-it amount over the rated amount, total is the worth-it amount rounded half up to whole dollars, and each category row is that category's worth-it amount over its rated amount, rounded to a whole percent, with a row only for categories that have a rated purchase. Purchases missing from the list contribute nothing. The total card shows the kind sentence and no number exactly when something is rated and nothing is worth it. After any `changeRating`, the stats equal the stats recomputed from the final ratings alone.

**Validates: Requirements 7.9, 10.2, 10.7, 10.9, 11.1, 11.2, 11.3, 12.7**

### Property 9: Gauge visibility and order

*For any* ratings, the percentage and gauge are present exactly when five or more purchases are rated, and absent (with a count of ratings left) when fewer than five are rated. The gauge order lists every rated purchase once, worth-it pieces first, then not-worth-it pieces, each group in descending amount order. Piece widths sum to 100.

**Validates: Requirements 10.3, 10.4, 10.5, 10.6, 12.5**

### Property 10: Nice job copy

*For any* first review result, the badge and heading follow the copy rules: the worth-it count and "$X" when at least one purchase was worth it, and "N purchases reviewed" with the kind heading otherwise, including when every purchase was left out. The badge uses the singular form exactly when N is 1.

**Validates: Requirements 8.2, 8.3, 8.4, 8.5, 8.6**

### Property 11: Review button state

*For any* state on the dashboard, the button is disabled when no eligible purchases exist and the first review is pending. Otherwise it is "Continue review" when an unfinished later review exists. Otherwise it is "Review 5 more" and enabled when at least one eligible unrated purchase remains. Otherwise it is disabled with the message "You're all caught up."

**Validates: Requirements 9.5, 13.1, 13.4, 13.5, 13.6**

### Property 12: Gauge spoken value

*For any* purchase and rating, `sliderLabel` contains the store name, the amount to two decimals with a dollar sign, and the rating in words.

**Validates: Requirements 12.9**

### Property 13: Masking gate allow-list

*For any* object, including ones with extra, nested or wrongly typed fields, `maskPurchase` returns either null or an object whose keys are exactly the approved fields. `account` matches `••` followed by two digits, `isRefund` equals `amount < 0`, `needsCategory` equals an empty category, and `pending` equals a pending status. No output value contains a string that appears only in a non-approved input field.

**Validates: Requirements 16.2, 16.3, 16.4, 16.6**

### Property 14: Missing purchases never block a review

*For any* saved review set and any purchase list, including lists that drop some or all of the saved ids, `progress` counts every missing id as done, never returns a missing id as the current card, and reports the review complete once every present id is rated or left out. The tag and progress steps use these counts, and the nice job reviewed count includes missing ids.

**Validates: Requirements 7.8, 7.9, 7.10**

