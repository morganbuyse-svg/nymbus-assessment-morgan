# Implementation Plan: Getting started

## Overview

This plan builds on the review-and-dashboard spec, which must be built first because it provides the app, the server, the masking gate, the domain layer and the review and dashboard screens. The plan builds the server side first (config, Plaid interface, classification, ledger, sessions and routes), proving each piece with the Plaid stand-in. It then builds the browser logic, then the screens, then end-to-end flows. Property tests sit beside the code they check. The code is TypeScript throughout. No task needs real Plaid keys, except the one manual check at the end.

## Tasks

- [ ] 1. Add server configuration and the example environment file
  - [ ] 1.1 Implement `readConfig` in `server/config.ts`
    - Treat blank values as unset. Accept `DATA_SOURCE` of `sample` or `plaid` only, with `bankAvailable` true only for `plaid`
    - For `plaid`, require `PLAID_CLIENT_ID`, `PLAID_SECRET` and `PLAID_ENV=sandbox`, and name only the variable in any error
    - _Requirements: 10.3, 15.1, 15.3, 15.10, 15.11, 20.1, 20.3_
  - [ ] 1.2 Write property test for configuration
    - **Property 19: Configuration is safe**
    - **Validates: Requirements 8.5, 10.3, 15.3, 15.11, 20.1, 20.3, 20.5**
  - [ ] 1.3 Add `.env.example` and a smoke test
    - List `PORT`, `DATA_SOURCE`, `PLAID_CLIENT_ID`, `PLAID_SECRET` and `PLAID_ENV`, each blank with a one-line comment
    - Check that the names match what `readConfig` reads, that every value is blank, and that `git check-ignore .env` succeeds while `.env.example` is not ignored
    - _Requirements: 15.2, 15.4_
  - [ ] 1.4 Make `scripts/start.mjs` load `.env` when the file exists
    - Use `process.loadEnvFile`, and require Node 20.12 or later in `engines`. Check that `npm start` with no `.env` serves sample data
    - _Requirements: 15.1, 15.10, 20.4_

- [ ] 2. Build the Plaid interface and sync
  - [ ] 2.1 Define `PlaidApi`, `PlaidError` and `realPlaidApi` in `server/plaid/api.ts`
    - Call `https://sandbox.plaid.com` with `fetch`, send the client ID and secret as headers, time out after 15 seconds, and keep only `error_type` and `error_code` from a failure
    - Send `client_name`, `products: ["transactions"]`, `country_codes: ["US"]`, `language` and a random `userRef`, and no `redirect_uri` or webhook
    - Check each endpoint and field against Plaid's current docs while writing it
    - _Requirements: 10.1, 10.2, 10.10, 15.8_
  - [ ] 2.2 Implement `syncAll` in `server/plaid/sync.ts`
    - Read every page before returning, report `ready` from `transactions_update_status` and a non-empty cursor, and restart up to three times on a mutation-during-pagination error
    - _Requirements: 10.8, 10.9, 12.3_

- [ ] 3. Build the test support
  - [ ] 3.1 Add `tests/support/noPlaidNetwork.ts` and clear `PLAID_*` for every test
    - Fail any test that fetches a `plaid.com` host or loads Plaid's script, with a clear message, and never read `.env`
    - _Requirements: 19.2, 19.3_
  - [ ] 3.2 Write `FakePlaid` in `tests/support/fakePlaid.ts`
    - Implement `PlaidApi` and script: success, a bank not ready for N checks, no purchases, only old purchases, a sync that fails partway, a sync that changes while paging, a pending purchase that posts with a new id, a repeated public token, failing token, exchange and removal calls, and an Item already gone
    - Record every call so tests can count them
    - _Requirements: 19.1, 19.4_
  - [ ] 3.3 Write `secretScan` in `tests/support/secretScan.ts`
    - Generate random secret-shaped values and search response bodies, headers, cookies, captured log lines and the built browser code
    - _Requirements: 15.9, 19.2_
  - [ ] 3.4 Write property test for sync paging
    - **Property 13: Sync reads everything before using any of it**
    - **Validates: Requirements 10.8, 10.9**

- [ ] 4. Classify and mask Plaid purchases
  - [ ] 4.1 Move `classify` from `scripts/plaid-sandbox-explore.mjs` to `server/plaid/classify.ts`
    - Keep its behavior, including the low-confidence-first rule, and have the script import it or keep a copy with a comment pointing to it
    - _Requirements: 17.5, 17.6, 17.7_
  - [ ] 4.2 Write property test for the category mapping
    - **Property 11: Category mapping follows the rules**
    - Build the reference table from `docs/plaid-category-rules.md`
    - **Validates: Requirements 17.5, 17.6, 17.7**
  - [ ] 4.3 Implement `plaidToSource` and update `maskPurchase`
    - Pick fields one by one, build `store` from the merchant name or name with digit-heavy tokens dropped and a 40-character limit, and take the mask's last two characters
    - Let a missing mask give `account: ""` instead of dropping the purchase, and make the review screens show no account text for it
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.8, 17.9, 20.8_
  - [ ] 4.4 Write property test for masked Plaid purchases
    - **Property 12: Plaid purchases come out masked**
    - **Validates: Requirements 9.5, 17.1, 17.2, 17.3, 17.4, 17.8, 17.9**
  - [ ] 4.5 Write the messy Plaid-shaped data test and the category row tests
    - Include account IDs, full account numbers, locations, raw categories, tokens and nested or unknown fields, and one small made-up example for each row of `docs/plaid-category-rules.md` that the Sandbox data can't show
    - _Requirements: 17.10, 17.11_

- [ ] 5. Build the ledger
  - [ ] 5.1 Implement `Ledger` in `server/ledger.ts`
    - Apply `added`, then `modified`, then `removed`. Merge by Plaid transaction id, keep the opaque id when a pending purchase posts, delete an entry that now classifies as skipped, and order by date then first seen
    - _Requirements: 13.4, 13.5, 13.6, 13.7_
  - [ ] 5.2 Write property test for the ledger
    - **Property 14: The ledger never duplicates or orphans**
    - **Validates: Requirements 13.4, 13.5, 13.6, 13.7**

- [ ] 6. Build sessions and routes
  - [ ] 6.1 Implement `SessionStore`, the cookie, the rate limiter, the origin check and the typed logger
    - Use a 32-byte random id, `HttpOnly`, `SameSite=Lax` and `Secure` over HTTPS. Read the session only from the cookie. Require a JSON content type and reject a mismatched `Origin` on state-changing routes. Expire sessions after 24 idle hours and remove their Items first
    - Log only `{ route, status, count, plaidErrorType, plaidErrorCode }`
    - _Requirements: 15.5, 15.7, 16.1, 16.2, 16.3, 16.6, 16.7, 16.8_
  - [ ] 6.2 Add the routes for config, sample source, link token and exchange
    - `/api/config` answers only `{ bankAvailable }`. Choosing sample removes any existing Item first. Exchange runs once for each public token, replaces an earlier connection, removes the old Item, and keeps a failed removal on the retry list without telling the person
    - Return only the fixed reason codes in the design
    - _Requirements: 8.5, 9.1, 9.2, 9.3, 9.4, 10.1, 10.4, 10.5, 12.2, 13.1, 13.2, 13.3, 13.8, 15.6, 20.2, 20.5_
  - [ ] 6.3 Add the routes for import check and purchases
    - Sample is ready at once. A bank runs `syncAll`, applies the result to the ledger together with the new cursor, and answers `waiting`, `ready` with the last week count, or `failed`. `/api/purchases` answers `{ purchases, today }` through the masking gate, or 409 `no-source`
    - _Requirements: 9.5, 10.8, 11.4, 11.11, 12.2, 12.3, 12.4, 13.4, 16.4, 20.6_
  - [ ] 6.4 Add the start-over route and session-end cleanup
    - Remove every Item (the connection and the retry list) first, treating an already-gone Item as removed, then delete the session and clear the cookie. A failure keeps the remaining tokens. No session answers success
    - _Requirements: 14.4, 14.5, 14.6, 14.8, 16.6_
  - [ ] 6.5 Write property test for one connection and one exchange
    - **Property 15: One connection, exchanged once**
    - **Validates: Requirements 13.1, 13.2, 13.3, 13.8**
  - [ ] 6.6 Write property test for start over
    - **Property 16: Start over is complete or retryable**
    - **Validates: Requirements 14.4, 14.5, 14.6, 14.8**
  - [ ] 6.7 Write property test for visitor isolation
    - **Property 17: Visitors never see each other**
    - Include requests that carry another session's id, token or Item id in the body, query and headers
    - **Validates: Requirements 16.2, 16.3, 16.4, 16.5, 16.10**
  - [ ] 6.8 Write property test for secrets
    - **Property 18: Secrets never leave the server**
    - Make Plaid calls fail with random error bodies and check that only fixed reason codes come back
    - **Validates: Requirements 15.5, 15.6, 15.7, 15.8**
  - [ ] 6.9 Write property test for the sample path
    - **Property 20: The sample path never touches Plaid**
    - **Validates: Requirements 9.3, 9.4**
  - [ ] 6.10 Write Supertest integration tests
    - Check cookie attributes and length, cross-origin rejection, rate limits, idle expiry with a fake clock, `/api/config`, and that a fresh server with no environment serves sample purchases
    - _Requirements: 9.2, 15.10, 16.1, 16.4, 16.6, 16.7, 16.8, 20.4, 20.6_

- [ ] 7. Checkpoint: the server works against the stand-in
  - Ensure all tests pass, then ask the user if questions arise.

- [ ] 8. Build the browser logic in `src/setup/` and `src/api/`
  - [ ] 8.1 Implement the setup record
    - Add `SetupRecord`, `serializeSetup` and `deserializeSetup` under `worth-it/setup`, never throwing and falling back to memory when storage is unavailable
    - _Requirements: 1.7, 3.8, 3.9, 4.3, 4.7, 5.1, 5.3, 5.4_
  - [ ] 8.2 Write property test for the setup record
    - **Property 2: Setup record round trip and robustness**
    - **Validates: Requirements 1.7, 3.8, 3.9, 4.3, 4.7, 5.1, 5.4**
  - [ ] 8.3 Implement `togglePick` and `canAdvance`, with the 12 value tiles and 13 spending types
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 4.3, 4.4_
  - [ ] 8.4 Write property test for picks
    - **Property 3: Picks respect their limits**
    - **Validates: Requirements 3.3, 3.4, 3.5, 3.6, 4.4**
  - [ ] 8.5 Implement `lastWeekCount` and `lastWeekHeading`
    - _Requirements: 11.5, 11.11_
  - [ ] 8.6 Write property test for the last week count
    - **Property 7: Last week count**
    - **Validates: Requirements 11.5, 11.11**
  - [ ] 8.7 Implement `startScreen`
    - Delegate to the review spec's `currentScreen` once the first review has started
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 5.2_
  - [ ] 8.8 Write property test for the start screen
    - **Property 1: Start screen follows the record**
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 5.2**
  - [ ] 8.9 Implement `applySpendingTypes` and `canChangeSource`
    - Keep ratings and saved review ids, start the first review when it hasn't started and an eligible purchase now exists, and allow a source change only as Requirement 13.10 says
    - _Requirements: 6.5, 7.8, 7.9, 13.10_
  - [ ] 8.10 Write property test for changing spending types
    - **Property 5: Changing spending types keeps what was done**
    - **Validates: Requirements 6.5, 7.8, 7.9**
  - [ ] 8.11 Write property test for source changes
    - **Property 6: Source changes are gated**
    - **Validates: Requirements 13.10**
  - [ ] 8.12 Replace the review spec's fixed category list with the saved spending types
    - Pass the saved types as the `discretionary` set to `selectReviewSet`, the dashboard's review button and `currentScreen`
    - _Requirements: 4.8, 6.1_
  - [ ] 8.13 Write property test for spending types driving the review
    - **Property 4: Spending types drive the review**
    - **Validates: Requirements 4.8, 6.1**
  - [ ] 8.14 Implement `src/api/client.ts`
    - Use a 15-second timeout, check each answer's shape, and return only `ok`, `reason` (a known code), `no-source` or `unreachable`. Make `usePurchases` use it and send `no-source` to the setup logic
    - _Requirements: 12.5, 12.17, 12.18, 12.19, 12.20, 20.9_
  - [ ] 8.15 Implement `importMachine`
    - Cover every state, event and effect in the design, with the 30-second slow limit, the 3-second check cadence and the 1.5-second sample hold
    - _Requirements: 10.5, 11.3, 11.4, 12.1, 12.2, 12.3, 12.4, 12.5, 12.8, 12.9, 12.10, 12.11, 12.12_
  - [ ] 8.16 Write property test for import outcomes
    - **Property 8: Import outcomes map to the right screen**
    - **Validates: Requirements 11.3, 12.1, 12.2, 12.3, 12.4, 12.5**
  - [ ] 8.17 Implement the problem table in `src/setup/problems.ts`
    - Give each kind its fixed words and buttons, with "Try sample data" on 20, 21, 22 and 25 only
    - _Requirements: 12.6, 12.7, 12.14, 12.16_
  - [ ] 8.18 Write property test for raw error text
    - **Property 9: No raw error text reaches the screen**
    - **Validates: Requirements 12.6, 12.14, 12.16**
  - [ ] 8.19 Write property test for retries
    - **Property 10: Retries keep ratings and picks**
    - **Validates: Requirements 13.9**

- [ ] 9. Build the Plaid window launcher
  - [ ] 9.1 Implement `LinkLauncher` and `realLauncher` in `src/plaid/launcher.ts`
    - Load Plaid's script only on the first `open`, refuse a second `open` while one is pending, destroy the handler when done, and report `success`, `exit` with `hadError`, or `load-failed`
    - _Requirements: 8.6, 10.1, 10.4, 10.6_
  - [ ] 9.2 Write `FakeLauncher` and a test that the sample path never loads the script
    - Play success, closed early, closed with an error and load failure, and check a double activation opens one window
    - _Requirements: 8.6, 10.6, 19.1, 19.4_

- [ ] 10. Checkpoint: the logic works before any new screen
  - Ensure all tests pass, then ask the user if questions arise.

- [ ] 11. Build the screens in `src/screens/setup/`
  - [ ] 11.1 Build the app shell, routing and effects runner
    - Provide the setup record, choose the screen with `startScreen`, run the import machine's effects with the API client and launcher, handle `no-source` as in Requirement 12, hide the tab bar, and fall back to screen 01 for a damaged record
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.9, 5.3, 10.7, 12.17, 12.18, 12.19, 12.20_
  - [ ] 11.2 Build `IntroScene` and screens 01 to 04
    - Keep one scene mounted so the ring never restarts, port the motion from `design-reference/motion.css`, show the pause button beside Skip and store the choice, show finished pictures going back and under Reduced_Motion, and go straight to 05 from "Start my transformation" and Skip
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11_
  - [ ] 11.3 Build screen 05 with Edit_Mode
    - Show the tag, count, tiles and states, a polite live region for the count, saved picks on return, and the Save and close variants
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 7.5_
  - [ ] 11.4 Build screen 06 with Edit_Mode
    - Show the 13 cards with the scrolling fade, saved picks, Back to 05, and the Save and close variants
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.9, 7.5_
  - [ ] 11.5 Build screen 07
    - Show the three points as a list. With no bank offered, show the notice and move focus to "Try sample data". Otherwise start the machine. Choose the 12.17, 12.19 or 12.20 notice from the record
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.7, 9.1, 12.17, 12.19, 12.20_
  - [ ] 11.6 Build screens 08 and 09
    - Show step status as text and icon, pause that stops only animation, the sample hold, the heading from `lastWeekHeading`, and the "Classify my choices" or "See my dashboard" button. Save setup as finished when import finishes
    - _Requirements: 6.2, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8, 11.9, 11.10_
  - [ ] 11.7 Build `ProblemScreen` for 20, 21, 22, 25 and the new server-not-answering screen
    - Use the `picture-standard` height, buttons at the bottom, focus on the heading, a live announcement, and the buttons and retries from Requirement 12
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8, 12.9, 12.10, 12.11, 12.12, 12.13, 12.15, 12.16_
  - [ ] 11.8 Build the Settings sheet
    - Open from a 44px Settings button, trap focus, close on Escape, return focus, and open screens 05 and 06 in Edit_Mode. Save keeps ratings and the saved review, and close discards changes
    - _Requirements: 7.2, 7.3, 7.4, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11_
  - [ ] 11.9 Build screen 19 and start over
    - Use the exact words. Call the start-over route, then clear every `worth-it/` key and show 01. Show the two failure messages, keep the button available, show loading with `aria-busy`, and ignore a second activation
    - _Requirements: 14.1, 14.2, 14.3, 14.7, 14.8, 14.9, 14.10, 14.11, 14.12_
  - [ ] 11.10 Add the Settings button and the empty state to the Dashboard
    - Put the button in the empty menu row slot. Replace the review spec's empty message alone with the message, the extra line and "Change my spending types", which opens screen 06 in Edit_Mode and starts the first review after a save if it can
    - _Requirements: 6.2, 6.3, 6.4, 6.5, 6.6, 7.1, 20.7_
  - [ ] 11.11 Write tests for screens 01 to 07
    - Check words, buttons, states, tab bar hidden, no-key notice and focus, no bank login field, `aria-pressed`, live regions, pause carrying across screens, and reduced motion
    - _Requirements: 1.9, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.9, 2.10, 3.1, 3.2, 3.7, 3.10, 4.1, 4.2, 4.5, 4.6, 8.1, 8.2, 8.3, 8.4, 8.7_
  - [ ] 11.12 Write tests for screens 08, 09 and every problem screen
    - Use fake timers for the 3-second checks, the 30-second slow limit and the 1.5-second hold. Check each trigger, words, buttons, focus and announcement, that sample is absent on the server-not-answering screen, and that no raw error text shows
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.6, 11.8, 11.9, 12.1, 12.5, 12.6, 12.7, 12.12, 12.15, 12.16_
  - [ ] 11.13 Write tests for the Settings sheet, Edit_Mode, screen 19 and the empty state
    - Check focus in and out, Escape, discard and save, the exact screen 19 words, both failure messages, the loading state, and that start over leaves the next visit looking new
    - _Requirements: 6.3, 6.4, 7.1, 7.2, 7.5, 7.6, 7.7, 7.10, 7.11, 14.1, 14.2, 14.3, 14.7, 14.8, 14.9, 14.10, 14.11, 14.12_
  - [ ] 11.14 Write the accessibility, motion and tone checks across every screen
    - Check button sizes and spoken labels, loading states, focus order, contrast, no color alone, Reduced_Motion finished states, no red, no "wasted" or "bad", accounts shown only as ••, an automated accessibility scan, and layouts at 320, 390, 430 and 1280px
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7, 18.8, 18.9, 18.10_

- [ ] 12. Test the whole flows and update the docs
  - [ ] 12.1 Write flow tests with `FakePlaid` and `FakeLauncher`
    - Cover the sample path, the bank path, closed early, an error, a slow bank, an empty week, only old purchases, our server not answering, retries from every problem screen with no duplicate purchases and no changed ratings, replacing one bank with another, a server restart, and start over from the dashboard
    - _Requirements: 10.1, 10.4, 10.5, 12.8, 12.9, 12.10, 12.11, 12.17, 12.18, 13.1, 13.2, 13.9, 13.11, 19.5, 19.6, 20.2_
  - [ ] 12.2 Update the docs
    - Add the purchases-without-a-recent-week limit to the README's known limits, note the Plaid Sandbox test login after checking Plaid's docs, add screen 26 (server not answering) to `design-reference/screens.md`, and fix the "Not designed yet" bullets this spec answers
    - _Requirements: 12.5, 12.13_

- [ ] 13. Final checkpoint
  - Ensure all tests pass, including the review spec's, run `.kiro/scripts/scan-secrets.sh`, and do the one manual check against real Plaid Sandbox with the owner's keys: open the window, see a slow first sync, replace the bank, and start over. Then ask the user if questions arise.
  - _Requirements: 15.9, 20.10_

## Notes

- The review-and-dashboard spec's own text still says the fixed category list, `DATA_SOURCE` refusing `plaid`, and a required account. Requirement 20 of this spec replaces those. Its design and tasks should be amended when this spec is built, or noted as superseded.
- Screen 26 has no picture yet. It reuses the screen 21 picture until the owner chooses one.
- Sandbox only. Production Plaid is out of scope and `readConfig` refuses it.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "2.1", "3.1", "3.3", "4.1", "8.1", "8.3", "8.5", "8.15", "9.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4", "2.2", "3.2", "4.2", "4.3", "6.1", "8.2", "8.4", "8.6", "8.7", "8.9", "8.12", "8.16", "8.17", "9.2"] },
    { "id": 2, "tasks": ["3.4", "4.4", "4.5", "5.1", "8.8", "8.10", "8.11", "8.13", "8.18", "8.19"] },
    { "id": 3, "tasks": ["5.2", "6.2"] },
    { "id": 4, "tasks": ["6.3", "6.4", "6.5"] },
    { "id": 5, "tasks": ["6.6", "6.7", "6.8", "6.9", "6.10", "8.14"] },
    { "id": 6, "tasks": ["7"] },
    { "id": 7, "tasks": ["10"] },
    { "id": 8, "tasks": ["11.1"] },
    { "id": 9, "tasks": ["11.2", "11.3", "11.4", "11.5", "11.6", "11.7"] },
    { "id": 10, "tasks": ["11.8", "11.11", "11.12"] },
    { "id": 11, "tasks": ["11.9", "11.10"] },
    { "id": 12, "tasks": ["11.13"] },
    { "id": 13, "tasks": ["11.14"] },
    { "id": 14, "tasks": ["12.1", "12.2"] },
    { "id": 15, "tasks": ["13"] }
  ]
}
```
