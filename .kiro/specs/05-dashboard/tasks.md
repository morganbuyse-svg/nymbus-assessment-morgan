# Implementation Plan: Dashboard

## Overview

Build this after Reviews (`.kiro/specs/04-reviews/tasks.md`) is done, because it uses Reviews' `back`, `done`, `endEnding` and `ending`, its `eligiblePurchases`, and the `data-ending-target` contract. Reviews has removed Undo, `NiceJobScreen`, `paused`, `niceJobPending` and the old review button, so there is nothing to remove here for those.

The plan has seven tasks, each with its tests inside. The order is: the pure module, the saved rating order, the shared parts, the Dashboard (5.1 to 5.3), Purchase_Details (5.4), Settings and the docs (5.5), and the final checks. Work stays in TypeScript with vitest, fast-check and Testing Library, which the repo already uses. While building, run only the tests for what changed. Run all of them once at the end.

For every screen, open its reference page in `design-reference/screens/` beside the build before moving on, list each difference, and fix it or take it to the owner. The visual check in task 7 is required and covers 5.1, 5.2, 5.3 and 5.4.

## Tasks

- [x] 1. Build the pure dashboard module
  - [x] 1.1 Move the money helpers to `src/domain/money.ts`
    - Move `percentOf`, `formatDollars` and `formatMoney` out of `stats.ts` and import them from the new file wherever they are used
    - Keep the existing tests that still pass
    - _Requirements: 2.1, 2.4_
  - [x] 1.2 Write `buildDashboard` and `ringTotals` in `src/domain/dashboard.ts`
    - Take Today as `YYYY-MM-DD` text and read the month from it with no `Date`
    - Return the totals, the capped Ring totals with the Everything else merge, the Category_Count, the waiting categories, the Recent_List ids (rating order first, then unordered ratings by date with list order for equal dates), the Ready_Count from Reviews' `eligiblePurchases`, the banner label and the month count that leaves out pending purchases and refunds
    - Show the rate from the first Counted_Purchase, with no five-rating wait
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.5, 5.8, 6.1, 6.2, 6.3, 6.9, 7.1, 7.2, 7.5, 7.6, 9.4, 10.1, 11.1, 11.6, 11.7, 11.8_
  - [x] 1.3 Write the hand-worked example tests
    - One rating of $12.50 gives 100%, Worth it $12.50, Not worth it $0.00
    - Shopping $248.00 worth it and $64.00 not worth it, and Dining $10.00 not worth it, gives 77%, Shopping 79%, shares 97% and 3%, with the arithmetic in comments
    - 1 of 8 rounds half up to 13%
    - Five ratings that give $546.70 across 5 categories
    - Pending, refund, Left out, unrated and missing purchases change no figure, and a rated purchase of Worth it $0.00 gives "0%" and "$0.00"
    - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.9, 5.8_
  - [x] 1.4 Write the 24-category and recent-list example tests
    - 24 categories give eight totals: the seven biggest in order, then "Everything else" last holding the rest and its own type, summing to Rated_Money, with the Category_Count still 24
    - A giant category with 23 tiny ones, drawn by the Ring, keeps every piece at 5% or more
    - Recent_List: ordered ids first, unordered ratings after them by date, newest first, equal dates in list order, fewer than four, and no Left out, unrated, pending or refund
    - Month count: Today in December and the browser's date faked to January gives "in December"; a missing Today uses the browser's date
    - Ready_Count equals the Eligible_Purchases, and the banner label is "Start rating", "Keep rating" or none
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 6.1, 6.2, 6.3, 7.1, 7.2, 7.5, 7.6, 11.1, 11.6, 11.7, 11.8_
  - [x] 1.5 Write property test for counted purchases only
    - **Property 1: Only counted purchases are summed**
    - **Validates: Requirements 2.1, 2.2, 2.3, 2.6**
  - [x] 1.6 Write property test for the rate
    - **Property 2: The rate matches the integer reference**
    - **Validates: Requirements 2.4, 2.5, 5.8**
  - [x] 1.7 Write property test for the Ring pieces
    - **Property 3: The Ring keeps at most eight ordered pieces for any number of categories**
    - Read each piece's share from consecutive icon positions, with a tolerance for the 0.1 px rounding in `ringPieces`
    - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5**

- [x] 2. Save the rating order and add clearing
  - [x] 2.1 Add `ratingOrder`, `clearRating` and the `changeRating` fix
    - In `types.ts`, `reducer.ts` and `storage.ts`: `rate` and `changeRating` move the id to the front, `clearRating` removes the Rating and the id, and Reviews' `back` removes the id as it takes the Rating back
    - `changeRating` must set the Rating of a purchase that has none or is Left out, which it ignores today
    - Read a missing or malformed `ratingOrder` as empty and drop ids with no Rating, and check that an old saved state still loads and its ratings still count
    - Write examples for: a clear returns the purchase to waiting, a tile tap after a clear rates it again, a tile tap after a leave out rates it again, Back in a review removes the id, and the id moves to the front on a change
    - _Requirements: 6.6, 6.7, 7.2, 7.3, 7.4, 7.12, 8.3, 8.4, 8.5, 8.7_
  - [x] 2.2 Write property test for saving
    - **Property 4: The rating order survives saving**
    - **Validates: Requirements 7.12**
  - [x] 2.3 Write property test for clearing
    - **Property 5: Clearing a rating is a round trip**
    - **Validates: Requirements 6.6, 8.4**

- [x] 3. Change the shared parts
  - [x] 3.1 Rebuild the Ring on category totals
    - The shared `Ring` takes the `ringTotals`, the Category_Count, the view and the selection. It works out its pieces with `ringPieces`, its middle text and its spoken labels itself, using `percentOf`. Delete any middle-text or piece code on the Dashboard side
    - Draw the three states from the reference pages: Worth it or not, Categories (middle in cents, such as "$546.70"), and no ratings yet. Put `data-ending-target` on the middle in all three
    - Write conformance tests: sizes, tokens, flat with no shadow, `aria-pressed`, live region, the Everything else label, and `data-ending-target` in every state
    - _Requirements: 3.4, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13, 4.3, 4.4, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 10.1, 10.2, 15.1_
  - [x] 3.2 Take the button out of `AllTransactionsCard` and `ValuesSection`
    - Change the shared parts, not copies: `AllTransactionsCard` becomes a plain 132px white card with no button and no focus, read as text. `ValuesSection` loses "Update my values" and gets the heading "Your values" with "What feels the most rewarding" under it. (Changed after the first walkthrough: the card gained an arrow that is only a picture, and the section got back an `aria-disabled` "Update my values" button that does nothing. See Requirements 11 and 12.)
    - Update their conformance tests so each checks the part holds no `button`
    - Note design-system R10.12 and R10.1 in the handoffs file as changed
    - _Requirements: 11.2, 11.3, 11.9, 12.1, 12.3, 12.6_
  - [x] 3.3 Compare the shared parts with their reference pages
    - Open the pages in `design-reference/system/` and `design-reference/screens/` beside the Switch, Ring, Money cards, Banner, All transactions card, Recent list and Values section, and fix each difference or take it to the owner
    - _Requirements: 1.5, 1.8_

- [x] 4. Assemble the Dashboard (5.1, 5.2, 5.3)
  - [x] 4.1 Rebuild `Dashboard.tsx` in the order of Requirement 1
    - Menu row with the Settings button, Switch, Ring, Money_Cards, Banner, All_Transactions_Card, Recent_List, Values_Section, with the month and count from `buildDashboard` and the answers from 2.2. Hide the section when no answers are saved
    - Hold the view in screen state, and clear the selection when the Switch changes
    - Remove the Gauge, the "ratings left" heading, the bar list and the five-rating code in `stats.ts` that only they used
    - Take Today from the purchases response through `src/api/client.ts`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2.7, 2.8, 4.1, 4.2, 4.5, 4.6, 4.7, 11.1, 12.2, 12.4, 12.5_
  - [x] 4.2 Wire the Banner and the Recent_List
    - Banner words and counts, hidden at zero, opening a Later_Review. Replace Reviews' temporary review button with it
    - Recent_List with at most four Purchase_Rows, "…" on a long store name, the spoken label from Requirement 7.10, and the empty line
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 7.7, 7.8, 7.9, 7.10, 7.11, 10.5_
  - [x] 4.3 Build the no-ratings state (5.3)
    - Empty Ring with up to five gray icons, "No ratings yet", the Banner right under the Ring as "Start rating", the Switch and Money_Cards hidden and returning with the first rating, and the Recent_List line
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8_
  - [x] 4.4 Host the Fresh_Login_Card and receive the endings
    - Render the card above the Switch while the connection needs a login, before the answer arrives. Check the rest still works
    - Add the hidden `h1` "Your dashboard" with `id="dashboard-heading"` and `tabIndex={-1}`. Scroll to the top in a layout effect when `state.ending` is set. Check that focus lands on the heading when Reviews ends an ending
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 15.1, 15.2, 15.3, 15.4, 15.5, 15.6_
  - [x] 4.5 Write the Dashboard tests and compare with 5.1, 5.2 and 5.3
    - Example tests: order, a changed Switch keeps the pieces, tapping and untapping a piece in each view, the Everything else piece, the banner count after a clear, a missing selected piece clears, the fresh login card at the top, scroll to the top when an ending starts, and heading focus
    - Open 5.1, 5.2 and 5.3 beside the build and fix each difference or take it to the owner
    - _Requirements: 1.1, 1.8, 4.3, 4.4, 4.5, 4.6, 5.1, 5.5, 5.6, 5.7, 6.6, 9.1, 14.2, 15.3, 15.5_

- [x] 5. Rework Purchase_Details (5.4)
  - [x] 5.1 Rebuild the screen on the shared parts
    - Tinted top, two rating tiles with the 3px `ink` edge and `aria-pressed`, the Leave out pill, the detail rows with "••42", no category change, and the slide unless reduced motion
    - Tap the other tile to change, tap the chosen tile to clear, tap a tile after a clear or leave out to rate again, Leave out sets Left out, announce each change, and stay open after a clear or leave out
    - Restore scroll and focus on Back, falling back to the first row when the row is gone
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10, 9.2_
  - [x] 5.2 Write the integration tests and compare with 5.4
    - Change a rating, go Back, and check the Ring, Money_Cards, rate, Banner and list all changed, with scroll kept and focus on the row
    - Clear a rating and check the Banner count rose and the row left the list. Tap a tile and check the row is back. Leave out a purchase and check it counts nowhere
    - Open 5.4 beside the build and fix each difference or take it to the owner
    - _Requirements: 6.6, 6.7, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.11, 9.1, 9.2_

- [x] 6. Settings (5.5) and the docs
  - [x] 6.1 Cut the Settings sheet to one row
    - Show a close button and "Start over" only. Remove the two edit rows and their `App.tsx` wiring if Onboarding task 5.4 has not already, and update `SettingsSheet.test.tsx` and `settingsFlow.test.tsx`
    - "Start over" opens 3.8. Check focus held while open, Escape closes, the page behind is inert, and focus returns to the Settings button
    - Compare the sheet with the sheet part in `design-reference/system/`
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_
  - [x] 6.2 Edit the README's "What's next" section
    - List the six destinations of Requirement 17 once each in the existing section, merging with items already there, with no second section. Say people change spending types or values by starting over
    - _Requirements: 17.1, 17.2, 17.3, 17.4_
  - [x] 6.3 Update `.kiro/specs/handoffs.md`
    - Mark rows 10, 11 (Dashboard part), 13, 14 and 32 as picked up by this spec, note the design-system R10.1 and R10.12 changes, and leave row 26 open
    - _Requirements: 2.11, 13.3_

- [x] 7. Final checks
  - [x] 7.1 Write the accessibility and token checks
    - `axe`, 44px targets, 4.5 to 1 contrast, no red, no color alone, "••42" only, no raw color, radius, shadow or duration in the Dashboard styles, finished state straight away under reduced motion, and only `transform` and `opacity` animated
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7_
  - [x] 7.2 Run the visual check
    - Add 5.1, 5.2, 5.3 and 5.4 to `scripts/visual-check.mjs` beside their reference pages at 390 x 844, and check 5.5 against the sheet part. Report each screen's difference and fix any above 2%. List any new token for the owner
    - _Requirements: 1.8, 8.11, 16.8_
  - [x] 7.3 Run everything once
    - Run the full test suite and `npm run build`, check nothing imports a removed file, run `.kiro/scripts/scan-secrets.sh`, and offer a local commit. Wait for approval. Do not push
    - _Requirements: 9.1, 9.4_

## Notes

- No task is optional. The properties and the edge-case tests are what the owner's "done when" asks for.
- Five properties are tested. The Recent_List order, the ready count and the Switch are covered by example tests.
- Property tests use `fast-check` with at least 100 runs, tagged `Feature: dashboard, Property N: <title>`.
- Task 6.1 and Onboarding task 5.4 touch the same files. Whichever runs second checks that the work is already done.
- In the worst case (one huge piece and seven small ones) two neighbouring Category_Icons can touch by about 2px, because the smallest piece is 5.1% of the Ring. Task 4.5 checks this beside the reference page and takes it to the owner if it shows.

## Task Dependency Graph

```json
{
"waves": [
  { "id": 0, "tasks": ["1.1", "2.1"] },
  { "id": 1, "tasks": ["1.2", "2.2", "2.3"] },
  { "id": 2, "tasks": ["1.3", "1.4", "1.5", "1.6", "1.7", "3.1", "3.2"] },
  { "id": 3, "tasks": ["3.3", "4.1"] },
  { "id": 4, "tasks": ["4.2", "4.3", "4.4"] },
  { "id": 5, "tasks": ["4.5", "5.1", "6.1"] },
  { "id": 6, "tasks": ["5.2", "6.2", "6.3"] },
  { "id": 7, "tasks": ["7.1", "7.2"] },
  { "id": 8, "tasks": ["7.3"] }
]
}
```
