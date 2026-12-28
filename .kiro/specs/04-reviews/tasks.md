# Implementation Plan: Reviews

## Overview

Reviews is mostly built and tested, so this plan covers only what is different. Each numbered task is one group of work with its own tests inside it. The order is: a check of the twelve pages for values with no token, how purchases are chosen, the review state (Back, Done, endings, saving), the shared progress bar, 4.1 and 4.2, the rating screen, the endings, wiring them into the app and the dashboard button, the visual check, and the docs.

The language is TypeScript, tested with vitest, fast-check and Testing Library, which the repo already uses. Nothing calls Plaid and nothing reads `.env`. Task 8 depends on tasks 5, 6 and 7. Task 10 depends on `scripts/visual-check.mjs` from the Welcome spec's task 8.1.

## Tasks

- [x] 1. Check the twelve pages for values with no token
  - Open `design-reference/screens/4.1` to `4.6` and `6.1` to `6.6` (`.html`) and list every color, size, time and shadow they draw. For each, find an existing token in `design-reference/tokens.css` or an existing shared-part style that already uses it. Candidates to check: the 0.35 second width change and its curve on the progress bar, the grey leave out card (`#8E978F`, `#3F4842`, `rgb(63 72 66 / 92%)`), the colored shadows under the two tiles (`rgb(90 70 190 / 80%)`, `rgb(70 140 90 / 85%)`) and `#B9C0BA`
  - Do not add a token. List each value that has none, with where it is used, for the owner to approve. Use no one-off value in the meantime
  - _Requirements: 17.2, 17.3_
- [x] 2. Choose the purchases
  - In `src/domain/selectReviewSet.ts`, add `eligiblePurchases(purchases, ratings, discretionary)`. Drop the `limit` parameter from `selectReviewSet`. For `first`, run the four passes in the design (strict, allow Subscriptions, allow a third from a category, allow a repeated store) with a store key of the trimmed, lower-cased name, and put the result back in newest-first order. For `later`, return every eligible id. Change the callers in `src/domain/screen.ts` and `src/screens/Dashboard.tsx` that pass a limit
  - Update `selectReviewSet.test.ts`, `selectReviewSet.property.test.ts` and `selectReviewSet.spendingtypes.property.test.ts`: the old one-per-category rule becomes the new rules, and no later set is capped at five
  - Write tests:
    - **Property 1: Chosen purchases are eligible and newest first**, for both kinds
    - **Property 2: The First review keeps its size and its rules**, with store names that differ only by case and spaces
    - **Property 3: Relaxing the rules keeps the strict choices**
    - **Property 4: A Later review holds every eligible purchase**, including old months and a left out purchase that must not return
    - Examples: fewer than five eligible, exactly five stores but three in one category, only Subscriptions left, and the sample file giving five purchases
  - **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 6.6, 11.1, 11.2, 11.3, 11.4**
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 6.6, 11.1, 11.2, 11.3, 11.4_
- [x] 3. Change the review state
  - In `src/domain/types.ts`, remove `niceJobPending`, `paused`, and the actions `undo`, `continueReview` and `finishNiceJob`. Add `ending?: "first" | "later"`, `hintSeen?: true`, and the actions `done`, `endEnding` and `hintSeen`. Make `back` the one action as in the design
  - In `src/domain/reducer.ts`, make `rate` set `ending` (and, for the First review, `firstReviewDone: true`) when it finishes the Review. Make `back` take back the last rating, throw the Review away when it has none, and do nothing while `ending` is set. Make `done` keep only the rated ids and set `ending: "later"`, or throw the Review away when nothing was rated. `startReview` clears `ending`. Keep `progress` as it is
  - In `src/domain/screen.ts`, drop `niceJobPending` and the `nice-job` screen and the paused rule. `currentScreen` returns `review` or `dashboard`. `reviewButton` returns only "Keep rating", disabled with "You're all caught up." when nothing is eligible
  - In `src/domain/storage.ts`, read the old `niceJobPending` and `paused` (a pending nice job gives `firstReviewDone: true`, a paused Review is dropped), write `hintSeen` when set, and never write `ending`, `niceJobPending` or `paused`. Check `src/state/useReviewStore.ts` still starts the First review once the shell allows it
  - Update the existing tests that name the removed pieces: `reducer.test.ts`, `reducer.undo.property.test.ts` (rename to back), `reducer.perpurchase.property.test.ts`, `screen.test.ts`, `screen.property.test.ts`, `screen.button.property.test.ts`, `storage.test.ts`, `storage.property.test.ts`, `useReviewStore.test.tsx`
  - Write tests:
    - **Property 5: Back undoes a rating**, one rating and a run of `n`
    - **Property 6: A rating changes one purchase only**, including another purchase from the same store
    - **Property 9: Saved state round trips and never holds an ending**
    - **Property 10: Older saved states keep every rating**
    - **Property 11: The First review is finished at its last rating, and its ending shows once**
    - Examples: Back on the first card of each kind throws the Review away, Back is ignored during an ending, Done with none and with some, a purchase that arrives after a Later review starts is not added, and a missing purchase counts as done
  - **Validates: Requirements 7.6, 8.1, 8.2, 8.3, 9.1, 9.2, 9.6, 9.12, 9.13, 10.10, 6.4, 6.5**
  - _Requirements: 6.4, 6.5, 7.6, 8.1, 8.2, 8.3, 8.4, 8.5, 8.9, 8.10, 8.11, 9.1, 9.2, 9.3, 9.6, 9.8, 9.9, 9.10, 9.11, 9.12, 9.13, 10.10, 11.5, 11.6, 11.7_
- [x] 4. Update the shared progress bar, the rating tiles and their numbers
  - Write `src/domain/reviewPosition.ts`: `stepFills`, `sessionFill`, their spoken words ("Purchase 2 of 5", "2 of 17 reviewed"), and `monthLine(date, position, total)` that reads the month from the `YYYY-MM-DD` text
  - In `src/ui/ProgressBar.tsx`, add the optional `currentFill` for the step bar (default 1, so setup screens do not change) and a width change over 0.35 seconds, using the token or value the owner approves from task 1. Under reduced motion the width jumps. Update `ProgressBar.test.tsx` and keep the setup screens' tests passing
  - In `src/ui/RatingButtons.tsx` and `src/styles/rating-buttons.css`, replace the on/off `dragged` prop with `pull` (0 to 1): the tile grows up to 6%, and the corner turns up to 24 degrees and grows up to 14%, all from that number. Remove the 7% `.rate-btn--dragged` rule. Add `pullToward(dx, dy)` to `src/domain/drag.ts`. Update `RatingButtons.test.tsx` and any screen that passes `dragged`
  - Write tests:
    - **Property 15: Progress fills match the position**
    - **Property 20: A tile's pull follows the drag**
    - **Property 16: The month line does not depend on the time zone**, run with `process.env.TZ` set to far-apart zones in separate runs
    - Examples: the step bar with half a current step, the continuous bar's `aria-valuetext`, and no change to a setup screen's bar
  - **Validates: Requirements 4.4, 5.9, 12.2, 12.3, 12.5**
  - _Requirements: 4.4, 4.5, 4.13, 5.9, 12.2, 12.3, 12.5, 12.6_
- [x] 5. Rebuild 4.1 and 4.2 as one screen
  - Rename the setup ids `"08"` and `"09"` to `"4.1"` and `"4.2"` in `types.ts`, `registry.ts`, `route.ts`, `App.tsx`, `importMachine.ts` and every test. Leave the `3.x` ids to the Connect spec
  - Write `src/setup/reviewIntro.ts` (`introCopy(count, setSize)`), and change `lastWeekHeading` to "N purchases last week" and "1 purchase last week". In `importMachine.ts`, make the hold `INTRO_HOLD_MS = 2500` and apply it to both Sources, and update the tests that expect 1.5 seconds
  - Write `src/screens/review/ReviewIntro.tsx`, and delete `Screen08.tsx` and `Screen09.tsx`. Draw 4.1 and 4.2 from the two reference pages with the shared `WhiteBadge` (lock icon at 224px scaled 1.22), the animation rows in `design-reference/animations.md` (`badge-spin-in`, `sort-card-in`, `sort-lock-swell`, `sort-shape-out`, `sort-orbit`, `sort-shackle-shut`, `sort-lock-done`, `count-land`, `badge-sparkle`, `rise-in`) and the hidden `progressbar` with three spoken steps. Both ids render this one component under one key so the badge stays mounted. Keep the pause button and the Pause_Choice. "Start my review" and "See my dashboard" call the props the shell passes
  - Write tests:
    - **Property 17: The intro words follow the counts**
    - **Property 18: 4.1 lasts at least 2.5 seconds**, over start times, ready times and both Sources, in `importMachine.property.test.ts`
    - Example: the last-week number is the one the Server counted from `today` in the `/api/purchases` answer, and the screens never read the browser's clock for it
    - Examples: the badge node is the same before and after the change to 4.2, no visible progress or step text on 4.1, the three spoken steps, only a pause button, the pause keeps the import running, the live region announces 4.2 and focus is not stolen, reduced motion shows the finished picture with no pause, one purchase and no purchases wording, a scan of `src/` that finds no `"08"` or `"09"` screen id
  - **Validates: Requirements 1.4, 2.3, 2.6, 2.7, 2.8**
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11, 1.12, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.13, 2.14, 2.15_
- [x] 6. Rebuild the rating screen (4.3, 4.4, 4.5, 6.1, 6.2, 6.3)
  - Rebuild `src/screens/ReviewScreen.tsx` on `MenuRow`, `ProgressBar`, `ReviewCardView`, `RatingButtons` and `LeaveOutPill`. First review: Back, the step bar with "N of M" and "Purchase N of M" spoken, "Swipe the card, or use the buttons". Later review: Back, the continuous bar, the "Done" pill, and the month line from `monthLine`. No tag, no Skip, no Undo, no tab bar. Back's spoken label says where it goes
  - Take the pointer logic into `src/screens/review/useCardDrag.ts`, and the leaving card, the grey cut-open card and 14 clippings into `src/screens/review/LeavingCard.tsx`. Keep `classifyDrag` and `shapeTransform` and add a test that both match `ratingFromDrag` and `shapeTransform` in `design-reference/helpers.js`. Each tile gets `pull` from `pullToward` while a card is dragged
  - Write `src/screens/review/useSwipeHint.ts`: plays the hint once on the first card of the First review when nothing is rated and `hintSeen` is not set, stops at the first touch or key, and dispatches `hintSeen`. The sway and label rows come from `animations.md`
  - Keep the keyboard rules (arrow keys on open, focus on the current card, ignored outside the card area, text fields and dialogs), the live-region announcements, and the 44px and spoken-label rules. Remove `review.css` rules the new parts replace
  - Write tests:
    - **Property 7: Every input gives the same rating**, mapping swipe, tile and key to the same action
    - **Property 8: Drags are classified as the reference says**
    - Examples: order and spacing of the parts on 4.3 and 6.1, the same parts on both, the account shown as the last two digits, the tag is not a button, Back's three spoken labels, Done shows only in a later review, the swipe hint plays once and never again after a touch or a key and never in a later review, the grey card at 40px and 70px of drag, 14 clippings, a tile's size follows the drag and is back to normal when the card is let go, the shape follows `shapeTransform`, the month changes across a boundary with no extra screen, the next card peeks, and reduced motion for each
  - **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.17**
  - _Requirements: 4.1, 4.2, 4.3, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 4.11, 4.12, 4.14, 5.9, 5.10, 5.11, 5.12, 5.13, 5.14, 5.15, 5.16, 6.1, 6.2, 6.3, 6.7, 7.1, 7.2, 7.3, 7.4, 7.5, 8.6, 8.7, 8.8, 8.12, 12.1, 12.4, 15.1, 15.2, 15.3, 15.4, 15.5_
- [x] 7. Build the endings (4.6, 6.4, 6.5, 6.6)
  - Write `src/domain/ending.ts` (`endingSummary`, `endingSteps`, `endingCopy`, `amountFontSize`, `endingAnnouncement`) and `src/domain/endingTarget.ts` (`ringMiddleY`, `badgeOffset`, `measureRingMiddle`). Money is added in whole cents. Remove `niceJobCopy` and its tests from `stats.ts`
  - Edit `design-reference/motion.css` (the owner approved this): `finish-close` hard-codes `50% 34%`, and it becomes `50% var(--ring-middle, 34%)` so 4.6 can land on a measured point. Change nothing else in that file
  - Write `src/screens/ReviewEnding.tsx` and `src/screens/review/useEndingTimeline.ts`, and delete `NiceJobScreen.tsx` and `nice-job.css`. Draw one `light-purple` `picture-full` with the shared `WhiteBadge` (not the lime badge), the confetti positions from the 4.6 page, the worth-it category shapes for 4.6, and five category shapes circling at 160px for 6.4 to 6.6 (`ring-turn`, `counter-turn`, never restarting between steps). Use the animation rows in `animations.md` for the circle opening, `finish-count-out`, `finish-count-in`, `finish-badge-glide`, and the move into the dashboard (`finish-shape-out`, `finish-fade-out`, `finish-heading-out`, `finish-badge-out`, `finish-text-out`, `finish-close`). Read each stay time from `--time-finish`, `--time-finish-count`, `--time-finish-worth`, `--time-finish-stats` and `--time-finish-leave`, with a fallback table that a test compares to `tokens.css`. Skip is the only button. Put each step's words in a polite live region always, and mark the picture `aria-hidden`. Measure the ring middle when it starts to leave and set `--by` or `--ring-middle`. Under reduced motion, skip the ending, announce the result and call `endEnding`
  - Add the development-only hold: `?hold=4.6`, `?hold=6.4`, `?hold=6.5` or `?hold=6.6` draws that step still, behind `import.meta.env.DEV`
  - Write tests:
    - **Property 12: An ending counts only this session**, including a missing purchase, a pending purchase, a refund and a rating made outside the Review
    - **Property 13: Ending steps follow the summary**
    - **Property 14: Ending words, dollars and the spoken result agree**
    - **Property 19: The ending lands on the measured middle**
    - Examples with fake timers: each step's words reach the live region with reduced motion off and on, the stay times and the order 6.4, 6.5, 6.6, then the Dashboard, Skip from each step, no 6.5 or 6.6 when nothing was worth it, the 4.6 badge when nothing was worth it, the same ending when nothing is left, the five shapes at 160px, reduced motion calls `endEnding` and sets the live region, the hold option is absent when `import.meta.env.DEV` is false, and the measured middle moves with a stubbed rectangle
  - **Validates: Requirements 6.5, 9.9, 10.2, 10.3, 10.4, 10.11, 10.13, 13.2, 13.4, 13.5, 13.6, 13.7, 13.9, 13.10, 13.11, 13.14, 13.16, 14.3, 14.4, 14.5**
  - _Requirements: 6.5, 9.9, 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.11, 10.13, 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7, 13.8, 13.9, 13.10, 13.11, 13.12, 13.14, 13.16, 14.3, 14.4, 14.5, 14.6, 14.7_
- [x] 8. Wire the screens into the app and the dashboard
  - In `src/App.tsx`, show the `ReviewIntro` for `4.1` and `4.2`, the rebuilt `ReviewScreen` for an open review, and the Dashboard otherwise, with `ReviewEnding` drawn over the Dashboard while `state.ending` is set. After `back` on the first card of the First review, clear `firstReviewAllowed` so 4.2 shows. Keep the Dashboard mounted under the ending, make it `inert` (with `aria-hidden`) while the ending plays, and scroll it to the top in a layout effect the moment `state.ending` is set, before the ending draws. Move keyboard focus to the Dashboard heading when the ending ends. Keep `LoadState` in front of every Reviews screen while purchases load or fail
  - In `src/screens/Dashboard.tsx`, make the review button start a Later review with every eligible purchase and read "Keep rating". Remove the "Continue review" branch and its focus effect. Put `data-ending-target` on the middle of the gauge. Do not change anything else on the Dashboard
  - Remove `src/screens/ReviewScreen.focusedKey.test.tsx` and other tests that only checked the removed pieces, after moving what they proved into the tests from tasks 3, 6 and 7
  - Write tests:
    - Flow examples through `App` with sample purchases: 4.1 then 4.2 then 4.3 then 4.6 then the Dashboard; Back from card one returns to 4.2 and Start picks again; a Later review from the Dashboard button that goes through a month change, Done, and 6.4 to 6.6; Done with nothing rated; Back on the first later card; a Later review with nothing eligible leaves the button disabled
    - Reopen examples: close during the First review and during a Later review and return to the same purchase, close during an ending and return to the Dashboard with no replay
    - Loading and failure: a reopened Review while purchases load shows "Getting your purchases", and a failure shows the message with ratings unchanged
    - The Dashboard has `data-ending-target` and the Dashboard under an ending shows the new totals, is inert while the ending plays and live again after it, and is scrolled to the top first even when it was scrolled down
  - _Requirements: 2.9, 2.10, 8.4, 8.5, 8.9, 8.10, 8.12, 9.4, 9.5, 9.6, 10.1, 10.12, 11.1, 11.7, 11.8, 11.9, 13.13, 13.15, 14.1, 14.2, 14.8, 14.9, 16.1, 16.2, 16.3, 16.4, 16.5_
- [x] 9. Checkpoint
  - Run `npm test` and `npm run build`. Confirm the property and example tests pass, nothing imports a deleted file, a scan of `src/` finds no `niceJobPending`, `NiceJobScreen`, `Screen08`, `Screen09` or `"Review 5 more"`, and the design-system scans (literals, tokens, motion) pass. Ask the user if questions arise
- [x] 10. Check the pictures
  - Add 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 6.1, 6.2, 6.3, 6.4, 6.5 and 6.6 to `scripts/visual-check.mjs`, each beside its reference page at 390 x 844. Seed the saved review state and sample data for the card screens, use the mouse for the swiping and leaving screens (4.4, 4.5, 6.2), seed a position in November for 6.3, and use the `?hold` option for the endings
  - Add every file this spec adds (`ReviewIntro.tsx`, `ReviewEnding.tsx`, `useCardDrag.ts`, `LeavingCard.tsx`, `useSwipeHint.ts`, `useEndingTimeline.ts`, `ending.ts`, `endingTarget.ts`, `reviewPosition.ts`, `reviewIntro.ts` and their CSS) to `src/design-system/checks/noLiterals.test.ts`, and fix any raw value it finds
  - Open each screen beside its page, list every difference, and fix it or ask the owner. Check pressed, focus, dragged, leaving and reduced-motion states too. Report each screen's percentage and diff image, and fix any above 2%
  - At the end, list for the owner every new token the pages need, with its value and where it is used
  - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6_
- [ ] 11. Docs, handoffs and the owner's test
  - In `.kiro/specs/handoffs.md`, mark rows 7 (Later reviews part), 11 (Reviews part), 12, 15, 16 and the Reviews part of 25 as done. Change Connect with Plaid Requirement 4.5 to 2.5 seconds, as the owner confirmed, and mark row 33 done
  - Check `README.md` and `docs/` for the old words ("Review 5 more", "Undo last", the nice job screen) and list what to update. Do not rewrite the old numbered docs, row 19 covers them
  - Run `npm test`, `npm run build` and `npm run visual`, and `.kiro/scripts/scan-secrets.sh` before offering a local commit. Ask the owner to run the First review on sample data, go back from card one, finish it, use "Keep rating", change months, tap Done, and watch 6.4 to 6.6 land on the graph. Do not push
  - _Requirements: 17.1_

## Notes

- Tasks marked with `*` are optional. None are, because the property tests and the edge-case tests are what the owner's "done when" asks for.
- Tasks 5, 6 and 7 each build a separate screen. They can run together, but each edits shared CSS or the registry, so check for clashes before merging.
- Task 8 edits `App.tsx` and `Dashboard.tsx`, which the Dashboard spec rebuilds next. Keep its changes to the two things listed so that spec has little to undo.
- The `finish-close` edit to `design-reference/motion.css` in task 7 is approved by the owner. Handoff row 27 covered other edits to that file.
- The new tokens from task 1 and task 10 need the owner's approval before they are added.
- While building, run only the tests for what changed, and run all of them once at the end (tasks 9 and 11).
- Property tests use `fast-check` with at least 100 runs, tagged `Feature: reviews, Property N: <title>`.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2", "4"] },
    { "id": 1, "tasks": ["3"] },
    { "id": 2, "tasks": ["5", "6", "7"] },
    { "id": 3, "tasks": ["8"] },
    { "id": 4, "tasks": ["9"] },
    { "id": 5, "tasks": ["10"] },
    { "id": 6, "tasks": ["11"] }
  ]
}
```
