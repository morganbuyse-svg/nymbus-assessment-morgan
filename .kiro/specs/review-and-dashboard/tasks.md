# Implementation Plan: Review and dashboard

## Overview

The plan builds the server and masking gate first, then the pure domain rules, then plain screens that get the review working from start to finish on sample data (task 6). After that it adds the details screens and the drag. Motion comes last. The code is TypeScript throughout.

## Tasks

- [x] 1. Set up the project and the one-command start
  - [x] 1.1 Create the app skeleton
    - Create the root `package.json` with React, Vite, TypeScript, Express, Vitest, React Testing Library, fast-check and Supertest
    - Add the `npm run dev` (Vite with a `/api` proxy, plus the server in watch mode), `npm run build` and `npm test` scripts
    - Add `src/main.tsx` and `src/App.tsx`, importing `design-reference/tokens.css` and the Bricolage Grotesque font
    - Keep `.env*` ignored and add no keys
    - _Requirements: 15.5, 15.6_
  - [x] 1.2 Write `scripts/start.mjs` and `npm start`
    - Use Node built-ins only. Install dependencies if `node_modules` is missing, run the build, then start the server
    - _Requirements: 15.1_
  - [x] 1.3 Build `AppFrame` with the layout
    - Full width from 320px to 430px with 20px side margins, a centered 430px column when wider, and no sideways scroll
    - _Requirements: 18.1, 18.2, 18.3_
  - [x] 1.4 Write layout tests at 320, 390, 430 and 1280px
    - _Requirements: 18.1, 18.2_

- [x] 2. Build the server, the masking gate and `/api/purchases`
  - [x] 2.1 Implement `maskPurchase` in `server/mask.ts`
    - Build each output field by field from the approved list, with `account` as `••` and two digits, and derive `isRefund`, `needsCategory` and `pending`
    - Return null for a missing or wrongly typed required value
    - _Requirements: 16.2, 16.3, 16.4, 16.5, 16.6_
  - [x] 2.2 Write property test for the masking gate allow-list
    - **Property 13: Masking gate allow-list**
    - **Validates: Requirements 16.2, 16.3, 16.4, 16.6**
  - [x] 2.3 Write the messy Plaid-shaped data test for the masking gate
    - Include account IDs, full account numbers, locations, raw categories, tokens, and unknown and nested fields, and check that only the approved fields come out
    - _Requirements: 16.7_
  - [x] 2.4 Implement `sampleSource`, `pickSource` and `createApp`
    - `GET /api/purchases` returns `{ purchases }` through the gate, with the static `dist/` and a SPA fallback
    - Read `PORT` (default 3000) and `DATA_SOURCE` (unset or `sample`). Refuse to start on an unknown source with a safe message
    - Log only the path, status and counts
    - _Requirements: 15.2, 15.3, 15.4, 16.1, 16.8_
  - [x] 2.5 Write server integration tests with Supertest
    - Use an empty environment, check that only approved fields come out, that `/` serves the screens, that an unknown `DATA_SOURCE` fails safely, and that no store names are in the log
    - _Requirements: 15.2, 15.3, 15.4, 16.1, 16.8_

- [x] 3. Checkpoint: the server runs from a fresh clone
  - Ensure all tests pass, then ask the user if questions arise.

- [x] 4. Build the domain rules in `src/domain/`
  - [x] 4.1 Define the `Purchase`, `Rating`, `ReviewState` and action types, and the discretionary categories, with `dining` shown as "Dining out"
    - _Requirements: 1.4, 1.8_
  - [x] 4.2 Implement `selectReviewSet` for first and later reviews
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 13.2, 13.3_
  - [x] 4.3 Write property test for review set selection
    - **Property 1: Review set selection**
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 10.8, 13.2, 13.3**
  - [x] 4.4 Implement `progress`, with missing purchases counting as done
    - _Requirements: 7.8, 7.9, 7.10_
  - [x] 4.5 Write property test for missing purchases
    - **Property 14: Missing purchases never block a review**
    - **Validates: Requirements 7.8, 7.9, 7.10**
  - [x] 4.6 Implement `reviewReducer` with the `rate`, `undo`, `back`, `startReview`, `continueReview`, `changeRating` and `finishNiceJob` actions
    - _Requirements: 4.2, 4.3, 4.4, 5.4, 6.2, 6.4, 8.9, 12.7, 13.2, 13.6, 13.7_
  - [x] 4.7 Write property test for per-purchase ratings
    - **Property 3: Ratings are per purchase**
    - **Validates: Requirements 5.4, 7.7**
  - [x] 4.8 Write property test for the undo round trip
    - **Property 6: Undo round trip**
    - **Validates: Requirements 6.2, 6.3, 6.4, 6.5, 8.9**
  - [x] 4.9 Implement `currentScreen`, including the case with no purchases
    - _Requirements: 7.6, 8.1, 8.10, 9.1, 9.2, 9.3, 9.4, 9.6, 13.8_
  - [x] 4.10 Write property test for screen routing
    - **Property 5: Screen routing follows state**
    - **Validates: Requirements 5.6, 7.6, 7.10, 8.1, 8.10, 9.1, 9.2, 9.3, 9.4, 9.6, 13.8**
  - [x] 4.11 Implement `computeStats`, `gaugeOrder`, `totalCopy`, `niceJobCopy` and `sliderLabel`
    - _Requirements: 8.3, 8.4, 8.5, 8.6, 10.2, 10.4, 10.7, 10.9, 11.2, 12.9_
  - [x] 4.12 Write property test for stats against a reference model
    - **Property 8: Stats match a reference model**
    - **Validates: Requirements 7.9, 10.2, 10.7, 10.9, 11.1, 11.2, 11.3, 12.7**
  - [x] 4.13 Write property test for left-out purchases
    - **Property 4: Left-out purchases are excluded from stats**
    - **Validates: Requirements 5.5, 10.2**
  - [x] 4.14 Write property test for gauge visibility and order
    - **Property 9: Gauge visibility and order**
    - **Validates: Requirements 10.3, 10.4, 10.5, 10.6, 12.5**
  - [x] 4.15 Write property test for the nice job copy
    - **Property 10: Nice job copy**
    - **Validates: Requirements 8.2, 8.3, 8.4, 8.5, 8.6**
  - [x] 4.16 Write property test for the gauge spoken value
    - **Property 12: Gauge spoken value**
    - **Validates: Requirements 12.9**
  - [x] 4.17 Implement `serialize` and `deserialize`, with a version and a clean reset on bad data
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_
  - [x] 4.18 Write property test for the saved state round trip
    - **Property 7: Saved state round trip**
    - **Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5**

- [x] 5. Build the plain screens, wired end to end
  - [x] 5.1 Implement `usePurchases` and `LoadState`
    - Show the loading words, then on failure "We couldn't load your purchases. Your ratings are safe." with "Try again"
    - Use a 10-second timeout and a shape check, keep saved state untouched, and announce each state
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5_
  - [x] 5.2 Write tests for loading, failure and retry
    - Use a fetch that hangs, fails and returns bad JSON, then try again
    - _Requirements: 17.1, 17.2, 17.3, 17.4_
  - [x] 5.3 Implement the review state store
    - Use `useReducer` and save to `localStorage` after every action, keep working from memory if storage fails, and restore on start
    - _Requirements: 7.1, 7.5, 7.6_
  - [x] 5.4 Build `ReviewScreen` with buttons and keys, without drag or motion
    - Add the menu row, the "N of M" tag, the heading and hint, the progress steps, the card with its masked account and a plain category tag, the peeking next card, the three buttons, "Undo last" and the live region
    - Add the `window` arrow-key listener, with focus moving to the card on open and on each change. Leave out Skip and the tab bar. In a later review, Back goes to the dashboard
    - _Requirements: 1.6, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 4.10, 6.1, 6.3, 6.5, 13.7_
  - [x] 5.5 Write example tests for the review screen
    - Check the text, tag, steps, card contents, no Skip, no tab bar, that the tag is not a button, the button order and size, the spoken labels, the live region, focus, that arrow keys work with no click, that keys and buttons give the same action, and Back in a later review
    - _Requirements: 1.6, 2.1-2.7, 4.1-4.10, 6.1, 13.7_
  - [x] 5.6 Build `NiceJobScreen` without the picture motion
    - Add the tag, the badge and heading from `niceJobCopy`, the text, "See my dashboard", and Back, which removes the last rating
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10_
  - [x] 5.7 Build a plain `Dashboard`
    - Add the total card from `totalCopy` and the "Share you'd repeat" rows with static bars
    - Show the state before five ratings with the rated shapes and the number of ratings left, and the empty state "There's nothing to review yet."
    - Add the review button ("Review 5 more", "Continue review", or disabled with "You're all caught up.")
    - _Requirements: 9.4, 9.5, 10.1, 10.5, 10.6, 10.7, 10.8, 10.9, 11.1, 11.2, 11.3, 13.1, 13.4, 13.5, 13.6_
  - [x] 5.8 Write property test for the review button state
    - **Property 11: Review button state**
    - **Validates: Requirements 9.5, 13.1, 13.4, 13.5, 13.6**
  - [x] 5.9 Write example tests for the nice job screen and the dashboard
    - Check the copy variants, Back, the dashboard order, the kind total sentence, the empty state and the caught-up state
    - _Requirements: 8.1-8.10, 9.4, 10.1, 10.5, 10.7, 10.9, 13.4_

- [x] 6. Checkpoint: the review works from start to finish on sample data
  - Ensure all tests pass. Then run `npm start`, do the first review with buttons and keys, see nice job and the dashboard, reload partway through, and start a later review. Ask the user if questions arise.

- [x] 7. Add the gauge and purchase details
  - [x] 7.1 Build a static `Gauge`
    - Draw the pieces with `gaugePiece` in `gaugeOrder`, with the knob at the rate, the legend, and a `slider` role with a spoken value. Arrow keys, taps and sliding select a purchase
    - _Requirements: 10.3, 10.4, 12.2, 12.9_
  - [x] 7.2 Build `PurchaseDetails`
    - Add the "Purchase details" button with `aria-expanded`, the store, the amount and rating, previous and next in gauge order, "Mark worth it" or "Mark not worth it" updating everything straight away, the selected piece at 46px with the others faded, and Escape to close
    - Hide the button before five ratings
    - _Requirements: 10.5, 12.1, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8_
  - [x] 7.3 Write example tests for the gauge and purchase details
    - Check opening, closing, Escape, `aria-expanded`, previous and next, and that changing a rating updates the figures
    - _Requirements: 12.1-12.9_

- [x] 8. Add the drag
  - [x] 8.1 Port `ratingFromDrag` and `shapeTransform` as `classifyDrag` and `shapeTransform`
    - _Requirements: 3.1, 3.2, 3.3, 5.2_
  - [x] 8.2 Write property test for drag classification
    - **Property 2: Drag classification**
    - **Validates: Requirements 3.1, 3.2, 3.3, 5.2**
  - [x] 8.3 Add pointer dragging to `ReviewCard`
    - The card and shape follow the finger, a short drag springs back, and a long one dispatches `rate`. The card turns grey with a "Leave out" label in the first 70px down
    - _Requirements: 3.1, 3.2, 3.3, 3.5, 5.1, 5.2_

- [x] 9. Checkpoint: everything works without motion
  - Ensure all tests pass, then ask the user if questions arise.

- [ ] 10. Add the motion
  - [~] 10.1 Add the card motion
    - The rated card leaves toward its choice, the new card's shape pops in and swells, and the left-out card goes through the shredder mask with clippings, using `motion.css`
    - _Requirements: 3.4, 5.3_
  - [~] 10.2 Add the nice job picture: the violet `picture-xl`, the lime badge, the worth-it shapes and one confetti burst
    - _Requirements: 8.11_
  - [~] 10.3 Add the dashboard motion: the gauge knob sweeps, the total rises and fades in, then the bars grow
    - _Requirements: 11.4_
  - [~] 10.4 Add reduced motion for every animation, so each screen shows its finished state straight away
    - _Requirements: 5.7, 8.11, 11.5_
  - [~] 10.5 Write reduced motion tests, so the finished states show and no animation runs
    - _Requirements: 5.7, 8.11, 11.5_

- [ ] 11. Check tone and accessibility
  - [~] 11.1 Write the tone and contrast tests
    - Scan all copy for "wasted" and "bad", check for no red in the rating colors, check that each rating color has a label or icon, check contrast with `contrast` from the helpers, and run an automated accessibility scan of each screen
    - _Requirements: 14.1, 14.2, 14.3, 14.4_

- [~] 12. Final checkpoint
  - Ensure all tests pass. Run `npm start` from a fresh clone, then ask the user if questions arise.

## Notes

- Every task names the requirements it covers, so each one can be traced.
- Property tests run at least 100 cases each and carry the tag `Feature: review-and-dashboard, Property N`.
- Task 6 is the first point where the whole review works on sample data. Motion is all in task 10.

## Task Dependency Graph

```json
{
  "waves": [
    {
      "id": 0,
      "tasks": [
        "1.1"
      ]
    },
    {
      "id": 1,
      "tasks": [
        "1.2",
        "1.3",
        "2.1"
      ]
    },
    {
      "id": 2,
      "tasks": [
        "1.4",
        "2.2",
        "2.3",
        "2.4"
      ]
    },
    {
      "id": 3,
      "tasks": [
        "2.5"
      ]
    },
    {
      "id": 4,
      "tasks": [
        "3"
      ]
    },
    {
      "id": 5,
      "tasks": [
        "4.1"
      ]
    },
    {
      "id": 6,
      "tasks": [
        "4.2",
        "4.4",
        "4.11",
        "4.17"
      ]
    },
    {
      "id": 7,
      "tasks": [
        "4.3",
        "4.5",
        "4.6",
        "4.12",
        "4.13",
        "4.14",
        "4.15",
        "4.16",
        "4.18"
      ]
    },
    {
      "id": 8,
      "tasks": [
        "4.7",
        "4.8",
        "4.9"
      ]
    },
    {
      "id": 9,
      "tasks": [
        "4.10",
        "5.1"
      ]
    },
    {
      "id": 10,
      "tasks": [
        "5.2",
        "5.3"
      ]
    },
    {
      "id": 11,
      "tasks": [
        "5.4",
        "5.6",
        "5.7"
      ]
    },
    {
      "id": 12,
      "tasks": [
        "5.5",
        "5.8",
        "5.9"
      ]
    },
    {
      "id": 13,
      "tasks": [
        "6"
      ]
    },
    {
      "id": 14,
      "tasks": [
        "7.1",
        "8.1"
      ]
    },
    {
      "id": 15,
      "tasks": [
        "7.2",
        "8.2",
        "8.3"
      ]
    },
    {
      "id": 16,
      "tasks": [
        "7.3"
      ]
    },
    {
      "id": 17,
      "tasks": [
        "9"
      ]
    },
    {
      "id": 18,
      "tasks": [
        "10.1",
        "10.2",
        "10.3"
      ]
    },
    {
      "id": 19,
      "tasks": [
        "10.4"
      ]
    },
    {
      "id": 20,
      "tasks": [
        "10.5",
        "11.1"
      ]
    },
    {
      "id": 21,
      "tasks": [
        "12"
      ]
    }
  ]
}
```
