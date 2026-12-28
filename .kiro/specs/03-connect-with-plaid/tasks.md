# Implementation Plan: Connect with Plaid

## Overview

Most of Connect with Plaid is already built and tested, so this plan covers only what is different. Each numbered task is one group of work with its own tests inside it. The order is: the missing color tokens, the category mapping (24 types, loan disbursements, the sample file), the server and fake-Plaid changes for the "needs a fresh login" state, the browser side of that state and its dashboard card, the screen id renames, the Delete my data sheet, the rebuilt 3.1, the five problem screens, the isolation and secret tests, the docs, the visual check, and the owner's own test.

The language is TypeScript, tested with vitest, fast-check and Testing Library, which the repo already uses. Nothing calls Plaid and nothing reads `.env`. Task 7 depends on task 6, because "Disconnect anytime" must not ship before Delete works. Task 11 depends on `scripts/visual-check.mjs` from the Welcome spec's task 8.1.

## Tasks

- [x] 1. Add the missing color tokens
  - Open `design-reference/screens/3.1` to `3.5` `.html` and the sheet part of the `3.8` page (not the retired bank page behind it). List every color the pictures really use
  - For each color, reuse an existing token in `design-reference/tokens.css` when the same color is already there. Otherwise add a new token with a comment saying what it is for. Do not ask the owner first
  - Check the shades named in the details file (`#8FC4FF`, `#7DB6F7`, `#FA935B`, `#EC6420`, `#C2E04A`, `#E3F87E`) and any others the pages use
  - At the end, list the new tokens for the owner, each with its value and where it is used
  - _Requirements: 15.3_

- [x] 2. Sort Plaid's categories into the 24 types
  - In `server/plaid/classify.ts`, add `DETAILED_RULES` (the table in the design), `PERSONAL_CARE_*` to `personal-care`, `HOME_IMPROVEMENT_*` to `home-goods`, and a skip with `leftOut: "loan disbursement"` for `LOAN_DISBURSEMENTS`. Keep the order in the design, with low confidence first. Make the same change in `scripts/plaid-sandbox-explore.mjs`. Make sure `shared/categories.ts` holds the 24 ids (`everything-else` is one of them), adding any Onboarding has not added
  - Work out `category` again for each row of `data/sample-transactions.json` that already has one, from its `plaidCategory`. Leave the 14 rows that have no category empty, even though they have a `plaidCategory`. Do not add a `games` row. Change nothing else in the file
  - Update `docs/plaid-category-rules.md`: add the 11 new types, move the changed rows (Home improvement, Gas, Parking, Tolls and the others in the table) out of their old types, add the `LOAN_DISBURSEMENTS` rule, and note that Plaid v2 categories use the same names
  - Write tests:
    - **Property 1: Every row of the new-type table maps to its type**, with one example for every row of the table beside it
    - **Property 2: Everything outside the table keeps its old category**, checked against a frozen copy of the old classifier in `tests/support/oldClassify.ts`
    - **Property 3: Low confidence always means no category**
    - **Property 4: Left-out money is never sent**, run through the adapter as well as `classify`
    - **Property 5: The Masking_Gate keeps the 24 app ids and blanks the rest**
    - **Property 6: The sample file agrees with the mapping, and the three copies agree**
  - **Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 5.12, 5.13, 5.14, 6.1, 6.2, 6.3, 14.5**
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 5.8, 5.9, 5.10, 5.11, 5.12, 5.13, 5.14, 6.1, 6.2, 6.3, 14.5_

- [x] 3. Let the server and the fake Plaid know a bank needs a login
  - In `server/plaid/api.ts`, change the interface to `createLinkToken(userRef, update?: { accessToken: string })`. With `update`, send `access_token` and no `products`. Never send `days_requested`. Update every caller's types to match
  - In `server/session.ts`, add `needsLogin: false` to a new connection. In `server/app.ts`, make `POST /api/import/check` answer `{ status: "needs-login" }` and set the flag when sync fails with `ITEM_LOGIN_REQUIRED`, and clear the flag on a good sync. Other failures still answer `failed`. Send no Plaid text
  - Add `POST /api/plaid/update-link-token`: 404 `not-configured`, 409 `no-source` (no session, no bank source or no connection), 502 `link-token-failed`, or `{ linkToken }`. Read no body, use the same link-token limiter, and use only `req.session.connection.accessToken`. Add no route that causes the needs-login state
  - Extend `tests/support/fakePlaid.ts` with a bank that needs a login (sync fails with `ITEM_LOGIN_REQUIRED` until fixed), a login that is fixed, helpers for one transaction of each new type, and a `LOAN_DISBURSEMENTS` row, and record whether a link token was made in update mode. Extend `tests/support/fakeLauncher.ts` with "update window closed early" and "update window succeeds" (it returns a public token, which the app must ignore). Update `fakePlaid.test.ts` and `fakeLauncher.test.ts`
  - Write server tests with the fake Plaid: the check answers `needs-login` and the body has no Plaid text, a good check clears it, the update token request has `access_token` and no `products`, a body naming another token is ignored, the first import maps to a failure the screens show as 3.3, and the route list has no way to trigger the state
  - _Requirements: 2.2, 2.8, 7.16, 9.2, 9.4, 9.5, 9.6, 9.12, 12.1, 12.3, 14.1_

- [x] 4. Show the fresh-login card on the dashboard
  - In `src/api/client.ts`, add `{ status: "needs-login" }` to `ImportCheck` and its parser, and `updateLinkToken(signal?)`. In `src/setup/importMachine.ts`, treat `needs-login` as the same event as `failed`, so the first import shows 3.3
  - Write `src/setup/freshLogin.ts`: the pure reducer with the events `checked`, `login-start`, `login-closed`, `login-failed` and `login-success`, and `checkStatus`, which maps `ready` and `waiting` to ok, `needs-login` to needs-login and `failed` to unknown
  - Add `refresh()` to `src/data/usePurchases.ts`: it loads purchases again without setting `status` to `loading`, replaces them on success, and changes nothing on failure
  - Add `src/screens/useFreshLogin.ts`: it runs `importCheck` once when the dashboard opens with Source Bank, without blocking the dashboard, and calls `refresh()` when the answer is `ready`. "Log in with Plaid" calls `updateLinkToken()`, opens the window through the existing launcher, and on success calls `importCheck()` again and refreshes the same way. It never calls `exchange`. Pass `refresh` from `App.tsx`, and render `FreshLoginCard` above the switch in `src/screens/Dashboard.tsx` while the card shows
  - Write tests:
    - **Property 7: A bank needs a fresh login exactly until a good check says otherwise**, including that `ready` and `waiting` both count as logged in
    - Dashboard examples with the fake Plaid and window: the dashboard shows before the check answers, the card shows its words and button, success removes the card without a public token sent, closing early and failure keep the card and show no problem screen, a double tap opens one window, and ratings are unchanged
    - Quiet reload example: when the check answers `ready`, on open or after a fresh login, the purchases load again and the new ones appear without the loading screen ever showing. `waiting` removes the card and loads nothing. A failed reload keeps the current purchases
  - **Validates: Requirements 9.3, 9.7, 9.8, 9.9, 9.10, 9.11, 9.14**
  - _Requirements: 7.16, 9.1, 9.3, 9.4, 9.7, 9.8, 9.9, 9.10, 9.11, 9.13, 9.14_

- [x] 5. Rename the screen ids
  - Change `"07"` to `"3.1"`, `"20"` to `"3.2"`, `"21"` to `"3.3"`, `"22"` to `"3.4"`, `"25"` to `"3.5"`, `"26"` to `"3.6"` and `"19"` to `"3.8"` in `types.ts`, `registry.ts`, `route.ts`, `App.tsx`, `importMachine.ts`, the settings sheet and every test. Leave `"08"` and `"09"` alone
  - Run the whole suite to check nothing else names the old ids
  - _Requirements: 1.5, 7.1, 7.2, 7.3, 7.4, 7.5, 10.1_

- [x] 6. Rebuild Delete my data (3.8)
  - Write `src/setup/deleteRunner.ts` as in the design: it runs the server step, then the browser step, and returns `done`, `server-failed` or `device-failed`. Extra calls while running are ignored
  - Move `clearDeviceData` to `src/setup/clearDevice.ts`. It reads `motionPaused` with `loadSetup()`, removes every `worth-it/` key, calls `clearSetupMemory()` and, where they exist, `clearVisitPicks()` and `clearArrival()`, then saves `{ ...emptySetup(), motionPaused }`. Check `src/setup/record.ts` again before starting, in case the storage keys have changed
  - If the shared `Sheet` has no place for a picture above the heading, add an optional `picture` prop with its own class and tokens. Draw the shredder in `src/ui/ShredderPicture.tsx` from the `3.8` page, ignoring the retired bank page behind the sheet. Update `Sheet.test.tsx`
  - Replace `Screen19.tsx` with `DeleteSheet.tsx`: the shared `Sheet`, the picture, the words in Requirement 10.1 and 10.2, `runDelete`, the two failure messages, loading with `aria-busy`, Keep, close and Escape. Register it as `"3.8"`. Remove `Screen19.tsx`, `screen-19.css` and their tests once the new tests cover the same cases
  - Write tests:
    - **Property 9: Deleting runs in order, stops at the first failure and says the right thing**
    - **Property 10: Clearing the device keeps only the pause choice**
    - Sheet examples: words and buttons, Keep, close and Escape keep data, a server failure and a device failure show their messages and keep the sheet, "already gone" carries on, a second tap while running does nothing, the pause choice survives, and a delete during a finishing connection drops the late result
  - **Validates: Requirements 10.4, 10.6, 10.7, 10.8, 10.9, 10.10**
  - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7, 10.8, 10.9, 10.10, 10.11, 10.12, 15.2_

- [x] 7. Rebuild the Connect screen (3.1)
  - Replace `Screen07.tsx` with `Screen3_1.tsx`: `MenuRow` with Back ("Back to step 2") and `ProgressBar` ("3 of 3"), the heading above the picture, the text, the three-point list, "Choose my bank", "Try sample data", the no-keys notice with focus on "Try sample data", and the restart notice
  - Draw the bank and four cards in `src/screens/setup/ConnectPicture.tsx`. The cards stream out first (`card-from-bank`), then the three points pop in after them (`shape-pop-in`), as in the 3.1 rows of `animations.md`. Under reduced motion show the finished picture and the three points. Remove `screen-07.css` and `Tag` use once nothing needs them
  - In `src/setup/noSource.ts`, set the notice to "Your bank connection ended, so you'll need to connect and rate again. Your picks are safe." and keep the `showSample` rule. Update the tests that name the old words. (Changed after the first walkthrough: there is no notice any more, and `showSample` is gone. See Requirement 11.)
  - Write tests:
    - **Property 11: A forgotten bank connection keeps picks and ratings**
    - Screen examples: words, list, buttons, Back label, focus on the heading, the order of the card and point animations, the finished state under reduced motion, no Plaid script before "Choose my bank", the no-keys notice and focus, and the restart notice
    - Remove 3.1's old picture height from the exceptions in `layout.test.tsx`
  - **Validates: Requirements 11.1, 11.2, 11.3, 11.4**
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.10, 3.1, 3.2, 3.3, 11.1, 11.2, 11.3, 11.4, 15.2, 15.3, 15.6_

- [x] 8. Rebuild the problem screens (3.2 to 3.6)
  - Draw the pictures in `src/screens/setup/ProblemPictures.tsx`: the pulled plug (3.2), the torn card (3.3), the snail (3.4) and the calendar (3.5). Each is one drawing on `light-purple`, hidden from screen readers, with colors from `tokens.css`. Screen 3.6 uses the 3.3 drawing
  - In `src/setup/problems.ts`, make "Try sample data" `secondary` on `closed`, `error` and `slow`, and keep it `tertiary` on `no-recent`. Add a flag so 3.4 has no Back button. In `ProblemScreen.tsx` use the new pictures at `picture-standard` height, the picture reaching both edges, and the buttons at the bottom
  - Write tests:
    - **Property 8: No screen ever shows raw error text**
    - One flow test for each row of the edge-case table in the design, using the fake Plaid and fake window: closed early, each of the four ways to fail, slow bank, no purchases this week with the local-date boundary, server silent for 15 seconds, fails or bad shape, no keys, restart, connect a different bank, sample after a bank, and "Try again", "Try sample data" and "Connect a different bank" creating no duplicates and leaving ratings alone
  - **Validates: Requirements 7.17**
  - _Requirements: 4.4, 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9, 7.10, 7.11, 7.12, 7.13, 7.14, 7.15, 7.16, 7.17, 7.18, 7.19, 7.20, 8.2, 8.7, 14.2, 14.3, 14.4, 15.7, 15.8_

- [x] 9. Check isolation and secrets
  - Extend `server/isolation.property.test.ts` to run every route this spec adds or changes, with two sessions and a request that names the other's connection
  - Make `tests/support/secretScan.ts` and `server/secrets.property.test.ts` also check the update route and a full needs-login flow: no link token, public token or access token in any response, cookie, log line or browser code
  - Write tests:
    - **Property 12: One visitor's actions never change another visitor's data**
    - The secret-scan example over a full needs-login flow
  - **Validates: Requirements 9.5, 13.2, 13.3**
  - _Requirements: 2.7, 9.5, 12.1, 12.5, 13.2, 13.3_

- [x] 10. Update the docs and the shared rules
  - In `.kiro/steering/architecture.md`, change the Hosting part: the hosted link offers the Plaid Sandbox test bank as well as sample data when `DATA_SOURCE=plaid`, keys go in the host's settings page and never in the repo, and a restart ends bank connections and the app says so. Keep every other section unchanged
  - Add `TRUST_PROXY` and `HOSTED` to `.env.example`, each blank with a one-line comment, and update `server/env-example.test.ts` if it lists the variables
  - In `.kiro/specs/foundations/requirements.md`, change R9.2.2 so an unfinished onboarding starts at 1.1 (picks and intro flag cleared, pause kept), and R9.4 to match Requirement 11.1 here. In `.kiro/specs/handoffs.md`, mark rows 1 to 6, 8, 9, 30 and 31 and the 3.1 part of row 25 as picked up by this spec
  - _Requirements: 1.1, 11.1, 13.1, 13.4, 13.5, 13.6_

- [x] 11. Check the pictures
  - Add 3.1 to 3.5 to `scripts/visual-check.mjs`, compare only the card for 3.7 and only the sheet for 3.8. Open each beside its reference page at 390 x 844, and list every difference. Fix it, or ask the owner. Check pressed, loading, error and reduced-motion states too
  - Add every file this spec adds (`ConnectPicture.tsx`, `ProblemPictures.tsx`, `ShredderPicture.tsx`, `DeleteSheet.tsx`, `Screen3_1.tsx`, `deleteRunner.ts`, `clearDevice.ts`, `freshLogin.ts`, `useFreshLogin.ts` and their CSS) to `src/design-system/checks/noLiterals.test.ts`, and fix any raw value it finds
  - _Requirements: 15.1, 15.3, 15.4, 15.5, 15.8, 15.9, 15.10_

- [x] 12. Checkpoint: run everything and connect the test bank
  - Run `npm test` and `npm run build`, and confirm the visual check passes for 3.1 to 3.5, the 3.7 card and the 3.8 sheet. Run `.kiro/scripts/scan-secrets.sh` before offering a local commit. Ask the owner to connect First Platypus Bank (`user_yuppie`, `pass_good`) and to see 3.3 by logging in as `user_good` with the password `error_ITEM_LOCKED` and closing the window. Do not push
  - _Requirements: 14.2, 15.1_

## Notes

- Tasks marked with `*` are optional. None are, because the property tests and the edge-case tests are what the owner's "done when" asks for.
- Task 2 changes what the app shows for sample data too, so the sample-path tests may need their expected categories updated.
- Tasks 4, 6, 7 and 8 each edit shared files (`App.tsx`, `registry.ts`, `ProblemScreen.tsx`), so the graph keeps tasks that touch the same file in different waves.
- Task 6 must finish before task 7 ships "Disconnect anytime".
- `Screen08.tsx` and `Screen09.tsx` (4.1 and 4.2) are left to the Reviews spec, apart from the id renames in task 5.
- The coverage-matrix test from the first draft was dropped. Requirement 14.2 is met by the edge-case tests in tasks 3, 4, 6, 7 and 8.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1", "2", "3", "5", "10"] },
    { "id": 1, "tasks": ["4"] },
    { "id": 2, "tasks": ["6", "8", "9"] },
    { "id": 3, "tasks": ["7"] },
    { "id": 4, "tasks": ["11"] },
    { "id": 5, "tasks": ["12"] }
  ]
}
```
