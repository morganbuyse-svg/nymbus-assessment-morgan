# Implementation Plan: Onboarding

## Overview

The plan starts with the data (24 categories, a record that accepts up to 12 values), then the pure pick logic with a property test for each rule, renames the screen ids and swaps the order, brings the shared choice tile in line with the reference pages, and then builds one `PicksScreen` for 2.1 and 2.2. It finishes with one task of tests for each requirement and one task for the visual check. The language is TypeScript, tested with vitest, fast-check and Testing Library, which the repo already uses.

The design-system parts (`MenuRow`, `ProgressBar`, `ChoiceTile`, the buttons) already exist, so this plan assembles them and changes only the tile. Task 8 depends on the Welcome spec's task 8.1 (`scripts/visual-check.mjs`). If that is not done yet, do that task first.

## Tasks

- [ ] 1. Add the 24 categories and lift the value limit
  - [ ] 1.1 Add the 11 new categories
    - In `src/domain/categories.ts`, add `fast-food`, `clothes`, `electronics`, `books`, `games`, `gifts`, `home-goods`, `personal-care`, `fitness`, `pets` and `gas-and-parking` to `LABELS`, and let `categoryShapeKey` return `other` for them. Do not change the existing 13 entries. Update the comments from 13 to 24
    - In `src/ui/icons.tsx`, add each id's path to `CATEGORY_ICON_PATHS`, copied from the 2.1 page's icon sprite (`books` uses `icon-learning`, `gifts` uses `icon-gift`)
    - _Requirements: 1.7, 8.5, 8.6_
  - [ ] 1.2 Write the example test for the categories
    - For all 24 ids: a name, an icon path that is not the "needs a category" icon, and a `--category-<id>` token defined in `tokens.css` that is not `--category-none` and not shared with another id. The original 13 ids, names and tokens equal a stored snapshot
    - _Requirements: 1.7, 8.1, 8.3, 8.5, 8.6_
  - [ ] 1.3 Lift the five-value limit
    - Remove `MAX_VALUES` from `src/setup/record.ts`. In `deserializeSetup`, accept unique strings with a length of 12 or fewer for `values`. Leave `picks.ts` alone, because the old screens still use it until task 5.3
    - _Requirements: 3.3, 10.3, 10.4_
  - [ ] 1.4 Write property test for the record round trip
    - **Property 7: A setup record round-trips, including 0 to 12 values**
    - Include a fixture for a record saved with five values and the original 13 ids
    - **Validates: Requirements 10.3, 10.4**

- [ ] 2. Write the pick logic
  - [ ] 2.1 Write `src/setup/onboardingPicks.ts`
    - `SPENDING_TYPES` (24, in the order of screen 2.1), `DEFAULT_TYPE_IDS` (the first 12), `REWARDS` (12, in the order of screen 2.2), `startingPicks` (visit picks, then the record, then the defaults), `togglePicks` (uses `togglePick(picked, id, null)`), `pickLine`, `mainButton`, `writePicks` and `onboardingFinished` as in the design
    - `startingPicks` drops ids not in the screen's list
    - Write `src/setup/visitPicks.ts` (memory only: `getVisitPicks`, `setVisitPicks`, `clearVisitPicks`)
    - _Requirements: 1.2, 1.4, 1.5, 1.6, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 3.4, 4.1, 4.5, 4.6, 5.8, 10.2, 10.7_
  - [ ] 2.2 Write property test for toggling
    - **Property 1: Toggling flips one id, with no limit and no duplicates**
    - **Validates: Requirements 1.6, 3.1, 3.2, 3.3, 3.4**
  - [ ] 2.3 Write property test for starting picks
    - **Property 2: A screen starts with the saved picks, or the defaults**
    - **Validates: Requirements 1.4, 1.5, 2.3, 2.4, 5.8**
  - [ ] 2.4 Write property test for the line above the button
    - **Property 3: The line above the button follows the count**
    - **Validates: Requirements 4.5, 4.6**
  - [ ] 2.5 Write property test for the main button
    - **Property 4: The main button stays with no picks and advances with any**
    - **Validates: Requirements 4.1, 5.4, 5.5**
  - [ ] 2.6 Write property test for writing picks
    - **Property 5: Writing picks changes only the screen's own field**
    - **Validates: Requirements 10.2**

- [ ] 3. Rename the screen ids and swap the order
  - [ ] 3.1 Change `"05"` and `"06"` to `"2.2"` and `"2.1"`
    - Update `src/screens/setup/types.ts`, `registry.ts`, `src/setup/route.ts` (`startScreen` returns `"2.1"` when there are no spending types, then `"2.2"` when there are no values), `Screen07.tsx` (Back goes to `"2.2"`), `IntroScene.tsx` (`navigate("2.1")`) and `App.tsx` (`editScreen`). Until task 5.3, the registry maps `"2.1"` to `Screen06` and `"2.2"` to `Screen05`, so the app keeps running
    - Update every test that names the old ids
    - _Requirements: 5.9, 10.1_
  - [ ] 3.2 Write `startOverIfUnfinished` and run it on load
    - In `src/setup/record.ts`, beside `clearIntroForStartOver` and reusing it: when `onboardingFinished` is false, return `introDone: false`, empty `spendingTypes` and `values`, and every other field (including `motionPaused`) unchanged. Otherwise return the record unchanged
    - Write `src/setup/arrival.ts` here, because `resetOnboardingMemory()` needs it: `markArrivalFromLaunch`, `peekArrivalFromLaunch` and `clearArrival` (module memory only)
    - Add `resetOnboardingMemory()` to `src/setup/visitPicks.ts` (it calls `clearVisitPicks()` and `clearArrival()`). Call it from the reset callback in `App.tsx` that "Delete everything" uses, and from the start-over check on load
    - Call `startOverIfUnfinished` once in `App.tsx` on the loaded record, before `startScreen`. Update the Foundations route tests that expected a returning person to reopen 2.1 or 2.2, and note handoffs row 31 as picked up for the code
    - _Requirements: 10.6, 10.7, 10.8_
  - [ ] 3.3 Write property test for starting over
    - **Property 9: An unfinished onboarding starts over, and a finished one is left alone**
    - **Validates: Requirements 10.6, 10.7**

- [ ] 4. Bring the choice tile in line with the reference pages
  - [ ] 4.1 Add the tile tokens (approved by the owner)
    - Add `--reward-learning` (`#B9A8FF`, the Learning tile's shape on 2.2) with a comment
    - Add `--time-tile-grow` (0.35s) and `--ease-tile-grow` (`cubic-bezier(0.3, 1.6, 0.5, 1)`) to `design-reference/tokens.css`, each with a comment saying what it is for, and `--time-tile-rise` and `--ease-tile-rise` only if no existing token matches `tile-rise` in `animations.md`
    - _Requirements: 9.3, 9.1_
  - [ ] 4.2 Add `TileShape` and update `ChoiceTile`
    - New `src/ui/TileShape.tsx` draws `{ shape, color, icon }` as the 2.1 page does: 40px, gloss stops .6 and 0, icon at `translate(23 23) scale(2.25)`. `ChoiceTile` takes `category` or `look`, draws through `TileShape`, and uses the new tokens for its transform transition (opacity transition unchanged). Update `ChoiceTile.test.tsx` and the parts a11y test
    - _Requirements: 2.5, 3.5, 3.6, 3.7, 8.1, 9.3, 12.2_
  - [ ] 4.3 Add the reward looks and icons
    - New `src/screens/setup/rewardLook.ts` with the table in the design. Add `REWARD_ICON_PATHS` (`entertainment`, `technology`, `friends-and-family`, `savings`, plus `learning` and `gift` aliases) to `src/ui/icons.tsx`, copied from the 2.2 page's sprite. Learning uses the new token `--reward-learning` from task 4.1
    - _Requirements: 2.2, 8.1, 12.3_

- [ ] 5. Build the screens
  - [ ] 5.1 Set the arrival flag from the Launch
    - `src/setup/arrival.ts` already exists from task 3.2. In `IntroScene.tsx`, call `markArrivalFromLaunch()` only when the Launch ran (not on Skip, and not under reduced motion), just before `navigate("2.1")`
    - _Requirements: 9.1, 9.2_
  - [ ] 5.2 Write `PicksScreen` and `ONBOARDING_SCREENS`
    - `src/screens/setup/PicksScreen.tsx` and `onboardingCopy.ts` as in the design: `MenuRow` with Back and `ProgressBar` (3 steps, words "1 of 3" or "2 of 3"), heading, text, scrolling list of `ChoiceTile`s, message line, primary button. The screen holds the shown picks in state and in `visitPicks` on each tap, and writes the record only on Next. The message is a `role="alert"` line, and on 2.2 the `pickLine` is a polite `role="status"`. Focus moves to the heading on open. New `onboarding.css` for the list (scroll, mask, padding for the check)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 3.1, 3.2, 3.3, 3.4, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 7.1, 7.2, 7.3, 7.4, 7.5, 7.7, 10.2, 10.5, 10.7, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_
  - [ ] 5.3 Register the screens and delete the old ones
    - Map `"2.1"` and `"2.2"` to two small wrappers over `PicksScreen`. Delete `Screen05.tsx`, `Screen06.tsx`, `screen05.css`, `setup-screen06.css`, their tests, and the `.value-tile`, `.spend-card` and `.picks-screen` rules. Remove `MAX_VALUES`, `VALUE_TILES` and the 13-item `SPENDING_TYPES` from `src/setup/picks.ts`, keeping `togglePick` and `canAdvance`. Check nothing still imports what was deleted, and that `Tag` is not used on these screens
    - _Requirements: 5.1, 10.1_
  - [ ] 5.4 Remove the edit entry (Requirement 6 is benched)
    - Remove `editScreen` and the edit wiring for 2.1 and 2.2 from `App.tsx`, and hide the Settings sheet rows for spending types and values in `SettingsSheet.tsx`, so no row opens a screen that no longer exists. Update their tests, and mark handoffs row 32 as picked up
    - _Requirements: 6_
  - [ ] 5.5 Add the opening motion
    - In `onboarding.css`, add the `.is-arriving .choice-tile` rule with `tile-rise` and `animation-delay: calc(0.18s + var(--tile-index) * 0.035s)`, so all 24 tiles are timed. Put `is-arriving` on the screen only when `peekArrivalFromLaunch()` was true on first render and Reduced_Motion is off. Add `circle-reveal`, `tile-rise` and the tile growth to the design-system motion test input
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6_

- [ ] 6. Add a test for each requirement
  - Words, tiles and order: render each screen and compare headings, text, tile names and order with `ONBOARDING_SCREENS`. Check there is no "No category" tile, the first 12 are picked on a clear record, and no tile is picked on 2.2
  - Picking and the message: check picked and unpicked looks and `aria-pressed`, that no tile is disabled or faded with all tiles picked, the message and `role="alert"` with nothing picked, that it goes on the next pick, the enabled button, the `N picked` status and the "Pick as many as you like" line, and that the message replaces the line on 2.2. Check there is no calculation or total on 2.2
  - Setup steps and Back: check the progress bar steps, words and spoken "Step N of 3", no step tag, the `navigate` target of Next and Back on each screen, and that picks are kept after Back within the visit. Check taps write nothing to the record, and Next writes the screen's own field
  - Start over when left: leave on 2.1 and on 2.2 after some taps (unmount, then load the saved record as a reload would). The app opens on 1.1, 2.1 shows the defaults again, and the pause choice is kept. A record with both picks saved opens where it did before. Check no Settings row opens 2.1 or 2.2
  - Delete everything: after taps on 2.1 and after the Launch has set the arrival flag, run the reset that "Delete everything" uses without reloading the page. Check `getVisitPicks` is empty, the arrival flag is cleared, 2.1 shows the defaults, and it does not play the opening motion
  - Layout and drawings: check DOM order, two columns, 66px tiles, 14px label, the scroll container, the 28px mask, the list padding that leaves room for the check, and 40px under the button. Check each of the 36 tiles has a name, an icon and a shape, and add the tile text pairs to the design-system color test
  - Motion: one test per animation that reads `animations.md` and compares name, length, delay and curve. Check `is-arriving` is set only after the Launch and not after Skip or Back, the tile delays for 24 tiles, and, with the media query mocked, the finished state under reduced motion with the outline, check and size intact
  - Keyboard, screen reader, privacy and ids: per screen, focus on the heading, Enter and Space on tiles, spoken labels, `aria-hidden` on the drawings. Check there is no input element and no network call, and that a scan of `src/` finds no `"05"` or `"06"` screen id
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 2.6, 3.3, 3.5, 3.6, 3.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 6, 7.1, 7.2, 7.3, 7.4, 7.5, 7.7, 8.1, 8.2, 8.4, 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 10.1, 10.2, 10.5, 10.6, 10.7, 10.8, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7_

- [ ] 7. Checkpoint
  - Run `npm test` and `npm run build`. Confirm the property and example tests pass, nothing imports a deleted file, and the design-system scans (literals, tokens, motion) pass. Ask the user if questions arise.

- [ ] 8. Match the reference pages
  - Extend the visual check: in `scripts/visual-check.mjs`, add 2.1 and 2.2, reached by tapping through the app from a clear record, as the welcome check does. Do not set the record first, because the start over rule would open a different screen. On 2.1 the Default_Types are picked. On 2.2, tap Good food, Entertainment and Learning. Also check 2.1 at 320 and 430 widths for wrapped names and no sideways scroll
  - Match the drawings: compare each screen with its page at 390 x 844 and fix what differs: icons, gloss, sizes, margins, the heading's lines. Use tokens for raw page colors, and ask the owner before adding any new one. Use `--category-housing` for the Housing tile's `#826BE9`
  - Run the check and report: run `npm run visual`, record each screen's percentage and diff image in the task notes, and fix any above 2%
  - _Requirements: 7.6, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_

- [ ] 9. Checkpoint for the visuals
  - Run `npm test`, `npm run build` and `npm run visual`. Report each screen's percentage and diff image, and that the behavior tests still pass. Ask the owner to compare both screens by eye too
  - _Requirements: 12.6_

## Notes

- All of the pure-logic property tests use `fast-check` with at least 100 runs, tagged `Feature: onboarding, Property N: <title>`.
- Tasks 5.2 to 5.5 edit the same few files, so they run one after another.
- Task 3.1 keeps the old screens under the new ids so the app builds between tasks. Task 5.3 removes them.
- Handoffs row 25 (replace each step tag) is picked up for 2.1 and 2.2 by task 5.2, and row 29 (rename the ids) by task 3.1. Row 30 (new types and Plaid) belongs to Connect with Plaid.
- The new tokens in task 4.1 are approved by the owner. Any other new token needs the owner's approval first.
- Requirement 6 (change the answers from the dashboard), Requirement 4.8 and Properties 6 and 8 are benched as future scope. The old tasks 2.7 (edit-mode property), 3.3 (saving spending types property), 5.4 (wire Edit_Mode) and 6.4 (edit mode tests) were removed or replaced, and come back with Requirement 6.
- Tasks 3.1, 3.2 and 5.4 touch `App.tsx`, so they run one after another.
- While building, run only the tests for what changed, and run all of them once at the end (tasks 7 and 9).

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.3", "4.1"] },
    { "id": 1, "tasks": ["1.2", "1.4", "2.1", "3.1", "4.2"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "2.5", "2.6", "3.2", "4.3"] },
    { "id": 3, "tasks": ["3.3"] },
    { "id": 4, "tasks": ["5.1"] },
    { "id": 5, "tasks": ["5.2"] },
    { "id": 6, "tasks": ["5.3"] },
    { "id": 7, "tasks": ["5.4"] },
    { "id": 8, "tasks": ["5.5"] },
    { "id": 9, "tasks": ["6"] },
    { "id": 10, "tasks": ["7"] },
    { "id": 11, "tasks": ["8"] },
    { "id": 12, "tasks": ["9"] }
  ]
}
```
