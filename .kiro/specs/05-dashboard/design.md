# Design Document

## Overview

The Dashboard (screens 5.1 to 5.5) is rebuilt on the shared parts from the design system. Most of the work is a new pure module that turns purchases and ratings into the totals the page shows. The screens draw only what that module returns, so a change to a rating cannot update one part and miss another.

**Build order.** This is built after Reviews and matches it. Reviews removes `undo`, `continueReview`, `finishNiceJob`, `niceJobPending`, `paused`, `NiceJobScreen` and the old review button. It adds `back`, `done`, `endEnding`, `hintSeen`, `ending` and `eligiblePurchases`. This design uses those and adds nothing that depends on the removed ones.

Key decisions:

1. **One pure module, `src/domain/dashboard.ts`.** It takes the purchases, the Ratings, the Rating_Order, the picked spending types and Today. It returns the totals, the Ring's category totals, the Recent_List ids, the Ready_Count and the month count. Nothing else computes money. This covers Requirements 2, 3, 5, 6, 7, 9, 10 and 11.
2. **The Ring does its own drawing maths.** It takes category totals in cents and the Category_Count, and works out its pieces (with `ringPieces` from `design-reference/helpers.js`), its middle text and its spoken labels. The module has no middle-text function and no piece model. Both use `percentOf` from `src/domain/money.ts`, so the rate on the Ring and in the tests round the same way.
3. **At most eight pieces.** `ringPieces` raises each piece to 8% and then scales all of them down to fit, so with many categories the slices shrink to nothing and the icons overlap. The module therefore passes the Ring at most eight totals: the seven biggest categories other than Everything else, then one "Everything else" total that holds every other category and the Everything else spending type. With eight pieces the worst case is one huge piece and seven small ones: 7 × 8 + 100 = 156, so the smallest piece takes 8 / 156 = 5.1% of the Ring. The count shown in the middle still counts every category.
4. **Recency is saved, not guessed.** Ratings have no time, so the Rating_Store gains `ratingOrder`, an ordered list of purchase ids. Making or changing a rating moves its id to the front. Clearing, or Back in a review taking a rating back, removes it. Ratings saved before this existed have no place in the order, so the Recent_List puts them after the ordered ones, newest purchase date first.
5. **Today comes from the Server.** `/api/purchases` already answers `{ purchases, today }`, and `src/api/client.ts` already reads `today` (or `null`). The All transactions month reads year and month from that `YYYY-MM-DD` text. The browser's date is used only when `today` is missing. For a bank, the Server's `today` is the browser's date, which the browser sends in the `X-Client-Date` header, so it agrees with Reviews Requirement 2.15. For sample data it is the sample file's own date, which is why a browser in January still sees "in December".
6. **`changeRating` must rate a purchase that has no rating.** Today it ignores a purchase with no Rating, so after a clear or a leave out on 5.4 a tap does nothing. It now sets the Rating for any purchase id. A new `clearRating` deletes a Rating.
7. **Shared parts change in one place.** `AllTransactionsCard` and `ValuesSection` still have a button inside, and the Ring still draws one piece per category. Each is fixed in the shared part and its conformance test, with no copy on the Dashboard.
8. **Settings has one row.** `SettingsSheet` loses the two edit rows and their wiring, which finishes handoff row 32 with Onboarding task 5.4.
9. **The Fresh_Login_Card is hosted, not built.** The Dashboard renders the shared `FreshLoginCard` above the Switch when the connection state says so (Connect with Plaid Requirement 9).
10. **Endings land on the Ring.** The Ring's middle carries `data-ending-target` in every state. The page scrolls to the top when `state.ending` is set, and has a hidden heading that takes focus when the ending ends.

## Architecture

```mermaid
flowchart TD
  Store[(Rating_Store: ratings, ratingOrder, review)] --> Reducer
  Purchases["/api/purchases: purchases and today"] --> Model
  Reducer --> Model[dashboard.ts: buildDashboard]
  Model --> Page[Dashboard screen]
  Page --> Parts[Shared parts: Switch, Ring, MoneyCards, Banner, AllTransactionsCard, RecentList, ValuesSection]
  Page -->|row tap| Details[Purchase_Details]
  Details -->|rate, clear, leave out| Reducer
  Page -->|Banner| Review[Later_Review 6.1]
  Page -->|Settings| Sheet[Settings_Sheet]
  Sheet -->|Start over| Delete[3.8 Delete my data]
  Conn[Connection state] --> Page
  Reducer -->|ending set| Page
  Page -->|scroll to top, heading focus| Ending[Ending_Screen]
```

The Server is not involved in any figure. The page needs the purchase list, `today` and the connection state, all of which exist.

## Components and Interfaces

### Domain: `src/domain/dashboard.ts` (new, pure)

```ts
export interface DashboardInput {
  purchases: readonly Purchase[];
  ratings: Ratings;
  ratingOrder: readonly string[];       // most recent first
  discretionary: ReadonlySet<string>;   // picked spending types
  today: string;                        // "YYYY-MM-DD" from /api/purchases
}

/** One total the Ring draws. Cents are whole numbers. */
export interface CategoryTotal {
  category: string;                     // "everything-else" for the last piece
  label: string;
  worthCents: number;
  notWorthCents: number;
}

export interface DashboardModel {
  hasRatings: boolean;                  // any Counted_Purchase
  ratedCents: number;
  worthCents: number;
  notWorthCents: number;                // ratedCents - worthCents
  ratingCount: number;                  // Counted_Purchases, for the banner label
  ringTotals: CategoryTotal[];          // at most eight, the Ring_Categories then Everything else
  categoryCount: number;                // every category with a Counted_Purchase
  waitingCategories: string[];          // up to five, for 5.3
  recentIds: string[];                  // at most four
  readyCount: number;
  bannerLabel: "Start rating" | "Keep rating" | null;
  monthCount: number;
  monthName: string;
}

export function buildDashboard(input: DashboardInput): DashboardModel;
export function ringTotals(totals: CategoryTotal[]): CategoryTotal[]; // the cap and the merge
```

`ringTotals` sorts the categories other than `everything-else` by rated cents (largest first, ties by id), keeps the first seven, adds every other category and the `everything-else` category into one last total, and drops that last total when it is zero. `buildDashboard` takes `readyCount` from Reviews' `eligiblePurchases`, so the Banner and a Later_Review cannot disagree. It adds integers only. The month name and the month match come from `today.slice(0, 7)`, with no `Date` and so no time-zone effect.

`src/domain/money.ts` (new) holds `percentOf`, `formatDollars` and `formatMoney`, moved out of `stats.ts`.

### Domain changes (on top of Reviews' reducer)

- `types.ts`: `ReviewState` gains `ratingOrder?: string[]`. `Action` gains `{ type: "clearRating"; id: string }`.
- `reducer.ts`: `rate` and `changeRating` move the id to the front of `ratingOrder`. `changeRating` now works on a purchase with no Rating or a Left out one. `clearRating` deletes the rating and the id from `ratingOrder`. Reviews' `back` removes the id from `ratingOrder` as it takes the rating back.
- `storage.ts`: read and write `ratingOrder`. A missing or malformed value reads as `[]`. Ids with no Rating are dropped on read.
- `stats.ts`: after Reviews removes `niceJobCopy`, remove the rest that only the gauge used: `RATINGS_NEEDED`, `computeStats`, `gaugeOrder`, `ratingsLeft`, `GaugePiece`, `CategoryRow`. Keep `sliderLabel` if still used.

### Screens and shared parts

| Part | Source | Props |
|---|---|---|
| `Switch` | design-system R10.9 | `value`, `onChange` |
| `Ring` | design-system R10.13, changed | `totals` (the `ringTotals`), `categoryCount`, `view`, `selected`, `onSelect`. It works out pieces and middle text. Carries `data-ending-target` on its middle in every state |
| `MoneyCards` | design-system R10.1 | `worthCents`, `notWorthCents` |
| `Banner` | design-system R10.8 | `label`, `readyCount`, `onOpen` |
| `AllTransactionsCard` | design-system R10.12, changed | `count`, `month`. A picture-only arrow, no button, no `onClick` |
| `RecentList`, `PurchaseRow` | design-system R10.11 and R10.15 | `ids`, `onOpen` |
| `ValuesSection` | design-system R10.1, changed | `answers`. Heading "Your values", line "What feels the most rewarding". No button |
| `Sheet` | design-system R10.16 and R11 | used by `SettingsSheet` |
| `FreshLoginCard` | Connect with Plaid R9 | none from this spec |

`Dashboard.tsx` holds `view` and `selected` in screen state, calls `buildDashboard` in `useMemo`, and renders the parts in the order of Requirement 1.1. It keeps `PurchaseDetails` as a screen opened by `selectedPurchaseId` (the existing `select` and `close` actions, which Reviews keeps).

The Ring's state is local. It tracks the selected piece, clears it when the view changes (the Dashboard passes `view` as a key) or when that piece is no longer in `totals`.

`PurchaseDetails.tsx` is reworked to screen 5.4: the tinted top, the two rating tiles with `aria-pressed`, the Leave out pill and the detail rows. A tap on the chosen tile dispatches `clearRating`. A tap on the other tile, or on any tile when none is chosen, dispatches `changeRating`. The slide is `page-slide-in`.

Focus and scroll: `Dashboard` records `window.scrollY` and the opened row's id when it opens details, and restores both on Back. If that row is gone, focus goes to the first row, or to the list card when it is empty.

Endings: `Dashboard` renders a visually hidden `<h1 id="dashboard-heading" tabIndex={-1}>Your dashboard</h1>`. A layout effect scrolls to the top when `state.ending` becomes set, before the ending paints. Reviews moves focus to the heading by that id when the ending ends.

Fresh login: `Dashboard` reads the connection state from the existing connection hook and renders the card above the Switch when it is `needs-login`, without waiting for the answer.

### README

The existing "What's next" section is edited so that it lists the six destinations of Requirement 17 once each, with no second section, and says people change spending types or values by starting over. Items already there (Spending tab, All tab, category changes, Manage bank, custom categories, values matching) are merged and not repeated.

## Data Models

```ts
// Rating_Store, saved in the browser
interface SavedState {
  ratings: Record<string, Rating>;
  ratingOrder: string[];     // new. Most recent first. Only ids present in ratings
  review: Review | null;
  // existing fields unchanged
}
```

Screen state (not saved): `view: "worth-it" | "categories"`, the Ring's selected piece, `selectedPurchaseId: string | null`, `settingsOpen: boolean`.

Rounding: percent = `percentOf(part, whole)` = `floor((200 * part + whole) / (2 * whole))`, half up in integers. Cents are integers throughout, converted from dollars with `Math.round(amount * 100)` once. The Ring converts cents to dollars only to call `ringPieces`.

Recent_List order: ids in `ratingOrder` that are Counted_Purchases, then the other Counted_Purchases by date descending, with list order for equal dates. The first four are shown.

## Error Handling

| Case | Behavior |
|---|---|
| No Counted_Purchase | `hasRatings` is false. Empty Ring, no Switch or Money_Cards (R10) |
| Nothing left to rate | `bannerLabel` is null. No banner (R6.3) |
| Rated purchase missing from the latest list | Counted nowhere (R2.3) |
| 24 categories rated | Eight pieces. The seven biggest, then "Everything else" (R3) |
| Selected piece no longer exists | Selection clears (R5.7) |
| Saved `ratingOrder` missing or malformed | Read as empty. Ratings sort by purchase date (R7.2) |
| Opened purchase no longer exists | Purchase_Details closes and the Dashboard shows |
| `today` missing in the response | Browser's local date for the month card (R11.8) |
| Very small category | Piece scaled to at least 5%. Label and middle text use real cents (R3.4, R3.6) |
| Long store name | One line with "…" (R7.9) |
| Bank needs a fresh login | Card at the top, everything else works (R14) |
| Ending starts while the page is scrolled | Page scrolls to the top first (R15.3) |
| Server restart ends a bank connection | Handled by Connect with Plaid R11 |

## Testing Strategy

Stack: Vitest, React Testing Library, jsdom, `axe-core`, and `fast-check` (already in the repo). Each property runs at least 100 iterations. Five properties cover the maths and the saved data. Everything else is an example test.

**Hand-worked examples** (for "Done when"), each with the arithmetic in a comment:

- One rating, Worth it, $12.50: rate 100%, Worth it $12.50, Not worth it $0.00.
- Shopping $248.00 worth it and $64.00 not worth it, Dining $10.00 not worth it: rate 248 / 322 = 77.0%, so 77%. Shopping 248 / 312 = 79.49%, so 79%. Categories view shares 312 / 322 = 96.9%, so 97%, and 10 / 322 = 3.1%, so 3%.
- A tie that rounds up: 1 / 8 = 12.5%, so 13%.
- Five ratings that give $546.70 rated across 5 categories, as on 5.2.
- Pending, refund, Left out, unrated and missing purchases change no figure. Worth it $0.00 with a rating gives "0%" and "$0.00".

**Ring with many categories.** Example tests with 24 categories (23 spending types plus Everything else): eight pieces, the seven biggest in order, "Everything else" last holding the rest plus its own type, the piece cents summing to Rated_Money, and the middle still saying "24 categories". A worst case of one huge category and 23 tiny ones keeps every piece at 5% or more.

**Recent list examples** (replacing a property): ordered ids first; unordered ratings after them by date, newest first, equal dates in list order; a changed rating moves to the top; Back in a review removes the id; Left out and pending never appear; fewer than four.

**Edge cases, one test each:** no ratings; all left out; nothing left to rate; a cleared rating returns the purchase to waiting; a left-out purchase leaves the list; after a clear or a leave out a tile tap rates again; a tiny category; a long store name ends in "…"; a fresh login card at the top while the rest works; the All transactions card holds no button, can't be focused, and shows "N in December" when the browser's date is in January and `today` is in December; `today` missing falls back to the browser's date; Settings has only "Start over"; Values has a heading, a line and no button.

**Endings:** `data-ending-target` is on the Ring's middle in the Worth it view, the Categories view and the empty Ring. Setting `ending` scrolls to the top and the heading takes focus when the ending is cleared.

**Integration tests** (Dashboard rendered with the real reducer): change a rating on 5.4, go Back, and check the Ring, Money_Cards, rate, Banner and list all changed, scroll kept and focus on the row. Clear a rating and check the Banner count. Open Settings and check the focus trap, Escape and focus return.

**Conformance and accessibility:** each shared part has its conformance test (design-system R10.20), with new checks that `AllTransactionsCard` and `ValuesSection` hold no `button`. Dashboard checks cover 44px targets, no red, token-only values, 4.5 to 1 contrast, `axe` clean, reduced motion showing the finished state, and only `transform` and `opacity` animating.

**Visual (required):** `npm run visual` compares 5.1, 5.2, 5.3 and 5.4 at 390 x 844 with the reference pages. 5.5 has no picture, so it is checked against the sheet part in `design-reference/system/`. While each screen is built, it is opened beside its reference page and every difference is fixed or taken to the owner.

## Correctness Properties

*A property is a statement that holds for every valid input. Each is checked by a `fast-check` test.*

### Property 1: Only counted purchases are summed

*For any* purchase list and any Ratings, Rated_Money SHALL equal the sum in cents of the amounts of purchases that are not pending, not refunds, in the list, and rated Worth it or Not worth it. No other purchase SHALL change any total, piece or rate, and Worth_It_Money plus Not_Worth_It_Money SHALL equal Rated_Money, with neither negative.

**Validates: Requirements 2.1, 2.2, 2.3, 2.6**

### Property 2: The rate matches the integer reference

*For any* purchase list and Ratings with Rated_Money above zero, the Worth_It_Rate SHALL equal `floor((200 * W + R) / (2 * R))` where W is Worth_It_Money and R is Rated_Money, SHALL be between 0 and 100, and SHALL be null exactly when there is no Counted_Purchase.

**Validates: Requirements 2.4, 2.5, 5.8**

### Property 3: The Ring keeps at most eight ordered pieces for any number of categories

*For any* purchase list and Ratings with any number of categories, `ringTotals` SHALL return at most eight totals: the up to seven largest categories other than Everything else in descending order, then one Everything else total last that holds every other category and the Everything else spending type. Their cents SHALL sum to Rated_Money. The Ring's pieces drawn from them SHALL each take at least 5% of the Ring, read from consecutive icon positions with a tolerance for the 0.1 px rounding of `ringPieces`.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

### Property 4: The rating order survives saving

*For any* valid state, saving the Rating_Store and reading it back SHALL give the same Ratings and the same Rating_Order, and any id in the Rating_Order SHALL have a Rating.

**Validates: Requirements 7.12**

### Property 5: Clearing a rating is a round trip

*For any* state and any purchase that has no Rating, rating it and then clearing it SHALL give the same Ratings, Rating_Order, totals, rate, Ready_Count and Recent_List as before.

**Validates: Requirements 6.6, 8.4**
