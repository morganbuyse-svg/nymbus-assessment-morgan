# Design Document

## Overview

Reviews is mostly built and the owner has used it. This design covers only what is different and lists what stays.

**What stays:** the reducer's `rate`, `startReview`, `changeRating`, `select` and `close` actions, `progress`, the saving and loading of ratings, drag classification (`classifyDrag`), the last-week count, the loading and failure screen, and the shared parts `ReviewCardView`, `RatingButtons`, `LeaveOutPill`, `SwipeLabel`, `MenuRow`, `ProgressBar` and `WhiteBadge`.

**What is different**

1. **How purchases are chosen.** The First review keeps up to five, one per store, at most two per category, Subscriptions last. A Later review holds every eligible purchase with no limit and no rules.
2. **What Back does.** One `back` action takes back the last rating, or on the first card throws the review away and goes to the screen before. `undo`, `continueReview`, `finishNiceJob`, `paused` and `niceJobPending` go.
3. **Done.** A new `done` action closes a Later review after at least one rating, or throws it away.
4. **Endings.** One `ReviewEnding` replaces `NiceJobScreen`. It plays 4.6, or 6.4 to 6.6, from counts of this session only, and lands on the middle of the dashboard graph by measuring it.
5. **The rating screen** is rebuilt on the shared parts, with the progress bar in the menu row, the two 92px tiles, the Leave out pill, the swipe hint, and (later reviews) a month line and a Done pill.
6. **4.1 and 4.2** become one `ReviewIntro` screen, replacing `Screen08` and `Screen09`, with ids `4.1` and `4.2`.
7. **The sample hold** is 2.5 seconds for both Sources.
8. **The dashboard** changes only its review button and one attribute (`data-ending-target`).

### Key decisions

| Decision | Why |
|---|---|
| Keep `selectReviewSet(purchases, ratings, discretionary, kind)` and drop its `limit`. The first kind gets the new rules and the later kind returns every eligible purchase. Export `eligiblePurchases(...)` for the callers that only need to know if any exist. | One function, one place for the rules. The old `limit` was only used for sets of five and for "is there any" checks. |
| The relaxing order is passes over the same newest-first list: strict, then allow Subscriptions, then allow a third from a category, then allow a repeated store. | It is the "reverse order" in screen 4.3, it is easy to test, and each pass only adds to the last. |
| `back` is one action. With a rating in this Review it takes the last one back. Without, it throws the Review away (`review: null`). | Screens 4.3 and 6.1 say Back takes back the last rating, and on the first card goes to 4.2 or 5.1. Throwing the Review away lets the next "Start my review" pick again. |
| `done` keeps only the ids that were rated, so the Review becomes finished and `progress` agrees. | The Review's saved shape stays the same, so no new field is needed to say it was stopped early. |
| `ending` is state but is never saved. | Confirmed item 4: closing the app during an ending returns to the Dashboard and does not replay. |
| `firstReviewDone` becomes true at the last rating of the First review, not when someone leaves the ending. | Same reason. Foundations R9.2.7 then opens the Dashboard on return. Old saved states with `niceJobPending: true` load as `firstReviewDone: true`. |
| Ending numbers come from `Review.rated`, the ids rated in this Review, and not from all ratings. | The owner's rule: later endings count only that session. `rated` already exists and is what Back reads. |
| One `ReviewEnding` component plays both 4.6 and 6.4 to 6.6. A pure list of steps (`first`, or `count`, `worth`, `stats`) drives it. | The pages say 6.4 to 6.6 are "built from the same parts as 4.6". One component means one set of confetti, shapes and badge motion. |
| The Dashboard stays mounted under the ending and marks its graph middle with `data-ending-target`. The ending measures that element when it starts to leave. | The owner's rule: find the middle by measuring, so it still lands when the new ring replaces the gauge, or when the 3.7 card pushes it down. 34% of the screen is the fallback. |
| `finish-close` in `design-reference/motion.css` hard-codes `50% 34%`. Change it to `50% var(--ring-middle, 34%)` and set `--ring-middle` in pixels. | Without it, 4.6 cannot land on a measured point. The owner approved this edit. |
| "Last week" is counted from `today` in the `/api/purchases` answer, which the Server already sends (`{ purchases, today }`). The browser's own clock is not read. | For a bank, `today` is the person's date (sent in `X-Client-Date`). For sample data it is the sample file's fixed date, so a browser in January still counts December's week. The Dashboard spec reads `today` the same way. |
| While `state.ending` is set, the Dashboard is wrapped in an element with `inert` (and `aria-hidden`). | One attribute removes it from the tab order, from taps and from screen readers, and it comes off when the ending ends. |
| A layout effect in `App.tsx` scrolls the Dashboard to the top the moment `state.ending` is set, before `ReviewEnding` mounts. | The ring's middle is measured on the page as drawn. The page is inert during the ending, so it cannot be scrolled again. |
| Each ending step puts its words in a polite live region, always. The drawn picture is `aria-hidden`. | The words are the same ones the badge shows, so reading them is not tied to reduced motion. Reduced motion still skips the picture and speaks the whole result at once. |
| `RatingButton` takes a `pull` from 0 to 1 in place of the on/off `dragged`. It sets the grow (up to 6%), the corner turn (up to 24 degrees) and the corner grow (up to 14%) from one number. `pullToward(dx, dy)` gives each tile's `pull`. | `screens.md` says the tile grows up to 6% as the card is dragged, so it must follow the drag. The old part grew 7% at once. |
| Durations are read from the tokens at run time (`readTime("--time-finish-count")`), with a fallback table that a test checks against `tokens.css`. | No one-off numbers, and jsdom has no tokens. |
| The Swipe_Hint flag (`hintSeen`) is saved in the review state. | "It never plays again" has to survive a reload, and the pick state is already the saved state. |
| `lastWeekCount` stays and keeps leaving out pending purchases. Only the words in `lastWeekHeading` change. | Confirmed item 2. |
| The ProgressBar gets one optional prop for a half-filled current step and a 0.35 second width change. Setup screens keep their look. | Screens 4.3 and 6.1 draw the current step half full. Design-system R5.4 says full. The design wins, but changing every setup screen is not asked for. |
| The visual check holds an ending at a step with a development-only `?hold=6.5` option that draws the still picture. | Reduced motion skips endings, so the check could not otherwise see them. `import.meta.env.DEV` keeps it out of the build. |

### Already built, kept as is

| Part | File |
|---|---|
| `rate`, `startReview`, `changeRating`, `select`, `close` | `src/domain/reducer.ts` |
| `progress` (done, current, position, missing ids) | `src/domain/progress.ts` |
| Drag classification and `shapeTransform` | `src/domain/drag.ts` |
| Saving and loading | `src/domain/storage.ts`, `src/state/useReviewStore.ts` |
| Last-week count | `src/setup/lastWeek.ts` |
| Totals and formatting | `src/domain/stats.ts` (`computeStats`, `formatMoney`) |
| Loading and failure screen | `src/screens/LoadState.tsx` |
| Shared parts | `src/ui/ReviewCardView.tsx`, `RatingButtons.tsx`, `SwipeLabel.tsx`, `MenuRow.tsx`, `ProgressBar.tsx`, `WhiteBadge.tsx`, `Buttons.tsx` |
| Import checks, problem screens, no-source handling | `src/setup/importMachine.ts`, `importRunner.ts`, `problems.ts`, `noSource.ts` |
| Reduced motion hook | `src/ui/useReducedMotion.ts` |

## Architecture

```mermaid
flowchart TD
  P31[3.1 Connect] --> I41[4.1 Categorizing]
  I41 -->|bank is slow| P34[3.4]
  I41 -->|nothing came in| P35[3.5]
  I41 -->|ready and at least 2.5 s| I42[4.2 Ready to start]
  I42 -->|Start my review| R43[4.3 Rate]
  I42 -->|nothing to review| D51[5.1 Dashboard]
  R43 -->|Back on first card| I42
  R43 -->|last card| E46[4.6 Ending]
  E46 -->|time-finish or Skip| D51
  D51 -->|Keep rating| R61[6.1 Rate, later]
  R61 -->|Back on first card, or Done with none| D51
  R61 -->|Done with some, or last card| E64[6.4 reviewed]
  E64 -->|none worth it| D51
  E64 --> E65[6.5 worth it]
  E65 --> E66[6.6 dollars]
  E66 -->|time-finish-leave| D51
```

State and screen choice:

```mermaid
stateDiagram-v2
  [*] --> NoReview
  NoReview --> Reviewing: startReview
  Reviewing --> Reviewing: rate (not last), back (has a rating)
  Reviewing --> NoReview: back (no rating)
  Reviewing --> Ending: rate (last), done (some rated)
  Reviewing --> NoReview: done (none rated)
  Ending --> NoReview: endEnding, or reload
```

In the code, `NoReview` is `review: null` or a finished review with no `ending`. `Ending` is `ending: "first" | "later"`, which is not saved, so a reload returns to the Dashboard.

## Components and interfaces

### Domain (pure, no React, no storage)

**`src/domain/selectReviewSet.ts`** (changed)

```ts
export function eligiblePurchases(
  purchases: readonly Purchase[], ratings: Ratings, discretionary: ReadonlySet<string>,
): Purchase[];                       // not pending, not refund, category in set, no rating; newest first, ties in list order
export function selectReviewSet(
  purchases, ratings, discretionary, kind: ReviewKind,
): string[];                         // first: at most 5 by the passes below. later: every eligible id
```

First-review passes, each over the whole eligible list, newest first, stopping at five: (1) not Subscriptions, new store, fewer than two of the category; (2) allow Subscriptions; (3) allow a third from a category; (4) allow a repeated store. Each pass only adds purchases not yet chosen. The result is put back in newest-first order. A store key is the name trimmed and lower-cased.

**`src/domain/types.ts`, `reducer.ts`, `screen.ts`, `storage.ts`** (changed)

```ts
interface ReviewState {
  firstReviewDone: boolean;
  ratings: Ratings;
  review: Review | null;
  hintSeen?: true;                    // saved
  ending?: "first" | "later";         // not saved
  selectedId: string | null;
}
type Action =
  | { type: "rate"; rating: Rating }
  | { type: "back" }                  // replaces undo and back
  | { type: "done" }                  // later reviews only
  | { type: "endEnding" }
  | { type: "hintSeen" }
  | { type: "startReview"; ids: string[]; kind: ReviewKind }
  | { type: "changeRating"; id: string; rating: Rating }
  | { type: "select"; id: string }
  | { type: "close" };
type Screen = "review" | "dashboard";  // the ending is drawn over the dashboard by `ending`
```

- `rate`: as today. When it finishes the Review, set `ending` to the Review's kind, and for the First review set `firstReviewDone: true`.
- `back`: ignored while `ending` is set. With ids in `review.rated`, take back the last one as `undo` does. Without, set `review: null`.
- `done`: ignored unless the Review is later. With rated ids, keep only those ids, set the cursor to the end, and set `ending: "later"`. Without, set `review: null`.
- `needsFirstReview` drops `niceJobPending`. `reviewButton` returns only "Keep rating", disabled with "You're all caught up." when nothing is eligible.
- `deserialize` accepts the old `niceJobPending` and `paused` fields: `niceJobPending: true` sets `firstReviewDone: true`, and `paused: true` drops the Review. `serialize` writes neither, and never writes `ending`.

**`src/domain/ending.ts`** (new)

```ts
interface EndingSummary { reviewed: number; worthIt: number; cents: number; categories: string[] }
endingSummary(review, ratings, purchases): EndingSummary    // from review.rated only; skips missing, pending, refund
type EndingStep = "first" | "count" | "worth" | "stats";
endingSteps(kind, summary): EndingStep[]                    // first: ["first"]; later: worthIt > 0 ? ["count","worth","stats"] : ["count"]
endingCopy(step, summary): { heading?: string; number: string; words: string }
amountFontSize(text): 60 | 52 | 46
endingAnnouncement(kind, summary): string                   // for reduced motion
```

Money is added in whole cents, and shown with `formatMoney`-style cents.

**`src/domain/endingTarget.ts`** (new)

```ts
ringMiddleY(rect: { top: number; height: number } | null, viewportHeight: number): number  // rect middle, or 34% of the height
badgeOffset(ringMiddleY: number, badgeMiddleY: number): number                               // value for --by
measureRingMiddle(root?: ParentNode): { top: number; height: number } | null                 // reads [data-ending-target]
```

**`src/setup/reviewIntro.ts`** (new): `introCopy(count, setSize)` returns the badge heading, the lines and the button, and `lastWeekHeading` changes its words to "N purchases last week".

**`src/domain/reviewPosition.ts`** (new): `stepFills(position, total)` (finished 1, current 0.5, rest 0), `sessionFill(reviewed, total)` (reviewed plus a half, over total, clamped 0 to 1), the spoken words for both, and `monthLine(date, position, total)`, which gives "December · 1 of 17". `monthLine` reads the month from the `YYYY-MM-DD` text and never makes a `Date` in local time.

### Screens

| File | What it does |
|---|---|
| `src/screens/review/ReviewIntro.tsx` (new, replaces `Screen08.tsx` and `Screen09.tsx`) | Draws 4.1, then turns into 4.2 without unmounting the badge. Both ids `4.1` and `4.2` render this one component under one key. Holds the hidden `progressbar`, the pause button and the live region. |
| `src/screens/ReviewScreen.tsx` (rebuilt) | 4.3 and 6.1. Menu row, heading, supporting line or month line, card stack, tiles, pill. Reads `review.kind` to choose the steps bar or the continuous bar, the hint line, and Done. |
| `src/screens/review/useCardDrag.ts` (new) | The pointer logic taken out of the old `ReviewCard`: start, move, release, spring back, and the "dragged toward" side for the tiles. |
| `src/screens/review/LeavingCard.tsx` (new) | The leaving copy of a rated card, the grey cut-open card for Leave out, and the 14 clippings. |
| `src/screens/review/useSwipeHint.ts` (new) | Plays the hint once on the first card of the First review, stops at the first touch or key, and dispatches `hintSeen`. |
| `src/screens/ReviewEnding.tsx` (new, replaces `NiceJobScreen.tsx`) | Draws 4.6 and 6.4 to 6.6 on `light-purple` from `endingSteps`, with confetti, shapes, the White_Badge and Skip. Puts each step's words in a polite live region and hides the picture from screen readers. Measures the ring middle when it starts to leave. |
| `src/screens/review/useEndingTimeline.ts` (new) | Steps through `endingSteps` with the token durations, handles Skip and Reduced_Motion (skip, announce), and calls `endEnding`. |
| `src/screens/Dashboard.tsx` (small change) | The review button starts a later review with every eligible purchase and reads "Keep rating". The gauge's middle gets `data-ending-target`. |
| `src/App.tsx` (changed) | Chooses `4.1`, `4.2`, the Review_Screen, or the Dashboard. When `state.ending` is set, it first scrolls the Dashboard to the top, then draws `ReviewEnding` over the Dashboard, which is made inert until the ending ends. After `back` on the first card of the First review, it also clears `firstReviewAllowed`, so 4.2 shows and the review is not started again at once. |

Removed: `Screen08.tsx`, `Screen09.tsx`, `NiceJobScreen.tsx`, `nice-job.css`, the old `ReviewCard` inside `ReviewScreen.tsx`, `niceJobCopy`, `Tag` and `UndoIcon` uses on the review screen.

### Shared part changes

`RatingButton`: the on/off `dragged` prop becomes `pull` (0 to 1), which scales the tile by `1 + 0.06 * pull`, turns the corner `24 * pull` degrees and grows it by `0.14 * pull`, through one CSS variable. The `.rate-btn--dragged` rule at 7% goes. `pullToward(dx, dy)` in `src/domain/drag.ts` gives `{ worthIt, notWorthIt }`: the sideways distance toward that tile over 80px, between 0 and 1, and 0 when dragging away or down.

`ProgressBar`: a new optional prop `currentFill` (default 1) for the step bar, and a width change over 0.35 seconds for both bars. That length has no token yet, so it is listed for the owner. The continuous bar's spoken value is passed as `label`. Setup screens do not pass it, so they do not change.

### Changes to setup

`src/setup/importMachine.ts`: the hold becomes `INTRO_HOLD_MS = 2500` for both Sources. `registry.ts`, `types.ts`, `route.ts`, `App.tsx` and tests rename `"08"` to `"4.1"` and `"09"` to `"4.2"`.

## Data models

- **Saved review state** (`worth-it/review`, version 1): `firstReviewDone`, `ratings`, `review`, and the new optional `hintSeen`. Old `niceJobPending` and `paused` are read and not written. `ending` is never written.
- **Review**: unchanged. `ids` (newest first), `kind`, `cursor`, `rated` (oldest first).
- **EndingSummary**: described above, built on demand from `review.rated`. It is never saved.
- **Intro copy**: the badge heading ("6 purchases last week"), the question ("Ready for your first review?"), the line (worded by set size), and the button.

## Error handling

| What goes wrong | What the person sees |
|---|---|
| Purchases fail to load, time out or have the wrong shape | The failure screen: "We couldn't load your purchases. Your ratings are safe." and Try again. Nothing saved changes. |
| A saved purchase is no longer in the list | It counts as done, is never shown, and is in no ending number. |
| Storage cannot be read or written | The app carries on from memory. No message. |
| Saved state is from an earlier version | Ratings are kept, a pending nice job counts as a finished First review, a paused Later review is dropped, and the Dashboard shows. |
| `[data-ending-target]` is not on the page | The ending lands on 34% of the screen height. |
| A tile or key is used while no card is current | Nothing happens. |
| Reduced motion is on | Endings are skipped and the result is spoken. |
| `today` is missing from the answer | Last week is not counted from the browser. The import check already counts it on the Server, so the screens use that number. |

## Testing strategy

TypeScript with vitest, fast-check and Testing Library, as the repo already does. Nothing here calls Plaid or reads `.env`. Property tests run at least 100 times and are tagged `Feature: reviews, Property N: <title>`. Rendered screens use examples, the shared-part conformance tests, the existing design-system scans, and the visual check. Existing tests that name the removed pieces (`undo`, `niceJobPending`, `paused`, `NiceJobScreen`, `Screen08`, `Screen09`) are changed, not kept.

### Edge cases and the test for each

| Case | Test |
|---|---|
| Fewer than five eligible | Property 2 (size is `min(5, eligible)`) |
| Nothing to review | Intro copy example: "Nothing to review yet" and "See my dashboard" |
| Pending, refund, uncategorized | Property 1 |
| Nothing worth it | Property 13 and 14 (6.4 only, then the Dashboard) |
| Everything left out | Property 12 (reviewed counts, worth it is zero), and the 4.6 badge example |
| One was worth it | Property 14 ("1 was worth it", "1 of 5 was worth it") |
| Done before rating anything | Reducer example: review is `null`, no `ending` |
| Back on the first card, first and later | Reducer examples and App examples (4.2 and the Dashboard) |
| A month runs out | Render example across a month boundary |
| Left out purchase comes back | Property 4 (never in a later set) |
| Closing during a later review | Storage example: same purchase, month and progress |
| Closing during an ending | Property 9 (`ending` never saved) and an App example |
| An old saved state | Property 10 |
| Reduced motion | Render examples for 4.1, 4.2, 4.3, 4.6, 6.4 to 6.6, and Property 14 for the spoken result |
| The Dashboard was scrolled down when the ending began | Render example: it is scrolled to the top first, and the measured middle is the one on the page as drawn |
| Tab or tap while an ending plays | Render example: the Dashboard under it has `inert` and cannot take focus |
| The 3.7 card above the graph | Property 19 and a render example with a stubbed rectangle |
| A very long store name | Render example: it ends in "…" and the card keeps its size |

### Covered by existing tests (kept, not restated)

`progress.property.test.ts` (missing ids, current, position, complete), `drag.property.test.ts` and `drag.test.ts`, `lastWeek.property.test.ts`, `stats.leftout.property.test.ts`, the contrast, tone and focus-ring tests, the motion scan, `noLiterals`, `layout.test.tsx` and `LoadState.test.tsx`.

## Correctness Properties

*A property is something that must hold for every input, so a generated test can look for a counterexample.*

### Property 1: Chosen purchases are eligible and newest first

*For any* purchase list, ratings, spending types and kind, every chosen id belongs to a purchase that is not pending, not a refund, has a category in the types, and has no rating. The chosen purchases are in newest-first order, and two with the same date keep their list order.

**Validates: Requirements 3.1, 3.2, 3.7, 3.8, 6.6**

### Property 2: The First review keeps its size and its rules

*For any* purchase list, the First review has `min(5, eligible count)` purchases. When the strict rules alone can fill five, no store is chosen twice, no category more than twice, and no Subscriptions purchase is chosen. Stores that differ only by capital letters or spaces count as one store.

**Validates: Requirements 3.3, 3.5, 3.6**

### Property 3: Relaxing the rules keeps the strict choices

*For any* purchase list, every purchase chosen by the strict rules is still chosen after the rules are relaxed. A Subscriptions purchase is chosen only when fewer than five others fit, and a third purchase from a category or a repeated store is chosen only after Subscriptions have been allowed.

**Validates: Requirements 3.4**

### Property 4: A Later review holds every eligible purchase

*For any* purchase list, ratings and spending types, the Later review's ids equal all the eligible ids, newest first, with ties in list order and no limit, including purchases from past months. A purchase that was left out or rated is never in it.

**Validates: Requirements 11.1, 11.2, 11.3, 11.4**

### Property 5: Back undoes a rating

*For any* review state with a current card and any rating, `rate` then `back` gives the original state. For any `n` ratings in a row, `n` calls of `back` give the original state, and the position, the progress and the next card follow from the state.

**Validates: Requirements 8.1, 8.2, 8.3**

### Property 6: A rating changes one purchase only

*For any* state and any rating, the new `ratings` differs from the old at the current purchase's id and nowhere else, including other purchases from the same store.

**Validates: Requirements 6.4, 6.5**

### Property 7: Every input gives the same rating

*For any* state, the swipe, the tile or pill, and the arrow key that mean the same rating lead to the same action, and so to the same state. Right, left and down give Worth it, Not worth it and Left out.

**Validates: Requirements 5.5, 5.6, 5.7, 5.17**

### Property 8: Drags are classified as the reference says

*For any* drag distances, `classifyDrag` and `shapeTransform` give the same results as `ratingFromDrag` and `shapeTransform` in `design-reference/helpers.js`. More than 80px right or left gives a side, more than 90px down and farther down than sideways gives Left out, and anything shorter gives no rating.

**Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.8**

### Property 9: Saved state round trips and never holds an ending

*For any* review state, loading the saved text gives the same state, with `selectedId` closed and `ending` absent. The saved text never contains `ending`, and keeps `hintSeen` and the review's ids and rated list.

**Validates: Requirements 7.6, 9.1, 9.2, 9.6**

### Property 10: Older saved states keep every rating

*For any* state in the earlier format, the new state keeps every rating. A saved `niceJobPending: true` gives `firstReviewDone: true`, and a saved `paused: true` gives no open review.

**Validates: Requirements 9.12**

### Property 11: The First review is finished at its last rating, and its ending shows once

*For any* First review, the rating that finishes it sets `firstReviewDone` and `ending: "first"`. No other action sets `ending: "first"`, and after `endEnding` no later action brings it back for the same review.

**Validates: Requirements 9.13, 10.10**

### Property 12: An ending counts only this session

*For any* purchase list, ratings and review, the summary's reviewed count is the number of ids in `review.rated` whose purchase is present, not pending and not a refund. The worth-it count is the number of those rated Worth it, never more than reviewed, and the dollars are the sum of their amounts in whole cents. Left out purchases add to reviewed and add nothing else. Changing a rating of a purchase outside `review.rated` leaves the summary unchanged.

**Validates: Requirements 6.5, 9.9, 10.4, 13.9, 13.10, 13.11**

### Property 13: Ending steps follow the summary

*For any* summary, a First review has the one step `first`. A Later review has `count` alone when nothing was worth it, and `count`, `worth` and `stats` otherwise.

**Validates: Requirements 13.4, 13.7**

### Property 14: Ending words, dollars and the spoken result agree

*For any* counts, the badge says "N were worth it" or "1 was worth it", "N of M were worth it" or "1 of M was worth it", and "N purchases reviewed" or "1 purchase reviewed", as the pages show. The dollars always have two decimals, and the font size is 60 for short text and never grows as the text gets longer. The words announced for each step are the words on that step's badge, and the spoken result for Reduced_Motion is the same words as the steps, leaving out the steps that do not apply.

**Validates: Requirements 10.2, 10.3, 10.11, 10.13, 13.2, 13.5, 13.6, 13.14, 13.16**

### Property 15: Progress fills match the position

*For any* position and total, the step fills are 1 before the current step, 0.5 at it and 0 after, and sum to the position minus a half. *For any* reviewed count and total, the continuous fill is the reviewed count plus a half, over the total, between 0 and 1, and never smaller after one more purchase is reviewed. The spoken words match the numbers.

**Validates: Requirements 4.4, 12.2**

### Property 16: The month line does not depend on the time zone

*For any* valid date text, position and total, the month line names the month written in the text, with the position and total, whatever the machine's time zone is.

**Validates: Requirements 12.3, 12.5**

### Property 17: The intro words follow the counts

*For any* last-week count and set size, the badge heading says "N purchases last week" or "1 purchase last week". The line below says "five", "four", "three", "two" or "one" to match the set size, and a set size of 0 gives "Nothing to review yet" and the button "See my dashboard".

**Validates: Requirements 2.3, 2.6, 2.7, 2.8**

### Property 18: 4.1 lasts at least 2.5 seconds

*For any* start time, ready time and Source, 4.2 appears at the later of the ready time and the start time plus 2.5 seconds.

**Validates: Requirements 1.4**

### Property 19: The ending lands on the measured middle

*For any* rectangle, the ring's middle is its top plus half its height, and moving the rectangle by `d` moves the middle and the badge offset by `d`. With no rectangle, the middle is 34% of the screen height.

**Validates: Requirements 14.3, 14.4, 14.5**

### Property 20: A tile's pull follows the drag

*For any* drag distances, each tile's pull is between 0 and 1, is 0 when the card is dragged away from that tile or straight down, never gets smaller as the card moves farther toward it, and is 1 at 80px, the distance that records the rating.

**Validates: Requirements 5.9**

## Requirement coverage

| Requirement | Covered by |
|---|---|
| 1 | Intro render examples, motion-table check, Property 18, import machine tests, visual check |
| 2 | Property 17, intro render examples, App flow example, a client example that the count uses `today` and not the browser clock, existing `lastWeek` property |
| 3 | Properties 1, 2 and 3, and a reducer example that the ids are saved |
| 4 | Property 15, render examples and conformance tests for the shared parts |
| 5 | Properties 7, 8 and 20, keyboard and focus examples, motion check |
| 6 | Property 6, render examples for the cut-open card and 14 clippings, motion check |
| 7 | Swipe hint render and event examples, Property 9 for the saved flag |
| 8 | Property 5, reducer and App examples, label examples |
| 9 | Properties 9, 10 and 11, existing `progress` property tests, storage and reopen examples |
| 10 | Properties 11, 12, 13 and 14, ending render examples (including the live region), visual check |
| 11 | Property 4, `reviewButton` examples, Dashboard example |
| 12 | Properties 15 and 16, render example across a month boundary |
| 13 | Properties 12, 13 and 14, timeline example with fake timers, ending render examples (including the live region) |
| 14 | Property 19, Dashboard attribute example, inert and scroll-to-top render examples, motion-table check |
| 15 | Existing contrast, tone and color tests, extended to the new states |
| 16 | Existing `LoadState` tests, plus one for a Review_Screen reopened while loading |
| 17 | `npm run visual` for twelve screens, `noLiterals`, `layout.test.tsx`, conformance tests |
