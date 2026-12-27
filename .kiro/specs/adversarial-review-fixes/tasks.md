# Implementation Plan

## Overview

Ten defects from the adversarial review are fixed in handoff order: B1 to B6 (server and data), B7 to B9 (screens), then B10. The order is: exploration tests that fail on current code, preservation tests that pass on current code, the fixes, then the full regression run. Never read or print `.env*` files. Work stays local and nothing is pushed.

## Tasks

- [ ] 1. Write exploration tests that fail on the current code
  - [ ] 1.1 Server session and gate exploration tests
    - Confirm the reviewer's line numbers first, then add failing tests for B1 (25-hour idle session returns data, no timer, parked removal never retried) and B2 (each probe in `server/mask.messy.test.ts`: dirty date, `FOOD_AND_DRINK_COFFEE`, `<img src=x>`, `txn_PLAIDRAWID`, `••ab`, long store, digit-run store)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8_
  - [ ] 1.2 Server race, proxy and ledger exploration tests
    - Add failing tests for B3 (delayed `syncPage`, source switched), B4 (delayed exchange, session deleted), B5 (forged `X-Forwarded-For`, unbounded maps, cookie `Secure` flag) and B6 (removal and posted row in separate batches)
    - _Requirements: 1.9, 1.10, 1.11, 1.12, 1.13, 1.14_
  - [ ] 1.3 Screen and date exploration tests
    - Add failing tests for B7 (dining contrast with no allow-list), B8 (rating key from a focused button), B9 (raw hex search of the listed files) and B10 (evening local time)
    - _Requirements: 1.15, 1.16, 1.17, 1.18_

- [ ] 2. Write preservation tests that pass on the current code
  - [ ] 2.1 Server preservation tests
    - Cover active sessions served and refreshed, start over, valid purchases keep the approved keys, all sample file rows pass the gate, same-ledger sync applies rows and cursor together, repeated public token makes one exchange call, same-batch pending-to-posted keeps the id, applying a batch twice is a no-op, and the sample source's own date
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.13_
  - [ ] 2.2 Screen preservation tests
    - Cover the contrast test for every other color pair, rating keys ignored in inputs and dialogs, and rating by click and keyboard activation
    - _Requirements: 3.10, 3.11_

- [ ] 3. Fix the server and data defects
  - [ ] 3.1 Fix idle sessions (B1)
    - Make `store.get` treat an expired session as missing without refreshing it, add `startSweeper` with an error-safe timer, start it in `server/index.ts` and stop it on `SIGTERM` and `SIGINT`
    - _Requirements: 2.1, 2.2, 2.3, 3.1_
  - [ ]* 3.2 Write property test for session expiry
    - **Property 1: Expired sessions are missing, active sessions are kept**
    - **Validates: Requirements 2.2, 3.1**
  - [ ] 3.3 Fix the masking gate (B2)
    - Validate `date`, `category`, `id`, `account` and `store` values in `server/mask.ts`, with the store cleaning moved to a helper shared with `server/plaid/adapter.ts`
    - _Requirements: 2.4, 2.5, 2.6, 2.7, 2.8, 3.3, 3.4_
  - [ ]* 3.4 Write property test for the masking gate
    - **Property 2: The masking gate emits only valid values**
    - **Validates: Requirements 2.4, 2.5, 2.6, 2.7, 2.8, 3.3**
  - [ ] 3.5 Fix sync and exchange races (B3, B4)
    - Capture the ledger before the sync await and discard a stale result, and check the session still exists after the exchange await, removing the new Item if not
    - _Requirements: 2.9, 2.10, 3.5, 3.6_
  - [ ]* 3.6 Write tests for late sync and exchange
    - **Property 6: A late sync or exchange affects no live state**
    - **Validates: Requirements 2.9, 2.10, 3.5**
  - [ ] 3.7 Ask the owner to confirm the hosted settings, then fix proxy and cookie hardening (B5)
    - Confirm the `TRUST_PROXY` and `HOSTED` names and the map cap defaults, then add them to `server/config.ts`, cap the session and limiter maps, set `Secure` from config, and document the host's proxy settings in the README
    - _Requirements: 2.11, 2.12, 2.13, 3.7_
  - [ ]* 3.8 Write property test for the map caps
    - **Property 3: Session and limiter maps stay within their caps**
    - **Validates: Requirements 2.12**
  - [ ] 3.9 Fix pending-to-posted ids across batches (B6)
    - Keep a capped, expiring link from removed pending ids in `server/ledger.ts`, and let a later posted row inherit the opaque id and order
    - _Requirements: 2.14, 3.8, 3.9_
  - [ ]* 3.10 Write property test for id continuity
    - **Property 4: A posted purchase keeps its opaque id across batches**
    - **Validates: Requirements 2.14, 3.8**

- [ ] 4. Checkpoint: server tests
  - Run the full test suite and `tsc`. Ask the user if questions arise.

- [ ] 5. Fix the screen defects
  - [ ] 5.1 Fix dining contrast (B7)
    - Compute the smallest lightening of `--category-dining` that gives `--ink` at least 4.5:1, show the value to the owner, then update the token and remove the allow-list entry in `src/a11y/colors.test.ts`
    - _Requirements: 2.15, 3.10_
  - [ ] 5.2 Fix arrow keys on focused controls (B8)
    - Ignore rating keys from interactive controls outside the card area in `src/screens/ReviewScreen.tsx`
    - _Requirements: 2.16, 3.11_
  - [ ] 5.3 Replace raw hex values with tokens (B9)
    - Swap each listed value for its matching token, and report values with no token (`#B9A8FF`, `#E3EEF9`, `#CFC2FF`, `#FFC93D`, `#FFE27A`, `#F3F9FF`) and the white sheen stops instead of inventing tokens
    - _Requirements: 2.17, 3.12_

- [ ] 6. Fix the date used for last week (B10)
  - [ ] 6.1 Send and validate the browser date
    - Send `X-Client-Date` from the screens' purchase and import-check calls, validate it in `server/app.ts`, and fall back to UTC when missing or invalid
    - _Requirements: 2.18, 3.13_
  - [ ]* 6.2 Write property test for the date choice
    - **Property 5: Today is the valid browser date, else UTC**
    - **Validates: Requirements 2.18**

- [ ] 7. Run regression and integration tests
  - [ ] 7.1 Confirm all exploration tests now pass and preservation tests still pass
    - Run the full suite and `tsc`, then `.kiro/scripts/scan-secrets.sh`
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9, 3.10, 3.11, 3.12, 3.13_

- [ ] 8. Checkpoint: final
  - Confirm the visual check by hand against the screens, then offer a local commit after the secrets scan. Ask the user if questions arise.

## Notes

- Tasks marked `*` are property tests or race tests and are optional, but each one maps to one design property.
- Any finding outside these ten bugs is reported to the owner, not fixed.
- The B5 names and defaults (task 3.7) and the B7 token value (task 5.1) need the owner's confirmation before they are applied.
- Local commits only, after the secrets scan and with the owner's approval. Never push.
