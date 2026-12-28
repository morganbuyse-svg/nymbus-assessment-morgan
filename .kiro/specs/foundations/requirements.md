# Requirements Document

## Introduction

Foundations holds the rules every journey spec depends on: how the app runs, where purchases come from, how secrets and visitors are kept apart, and what may reach the browser. The five journey specs (Welcome, Onboarding, Plaid Connection, Reviews, Dashboard) refer to this spec and do not restate it.

Almost all of it is carried over from the archived specs in `.kiro/specs-archive/`. Each requirement ends with a "Carried from" line so the trail back to the old numbering stays clear. The standing rules are in `.kiro/steering/architecture.md` and `.kiro/steering/data-and-privacy.md`. This spec turns them into things that can be checked.

Checked against the code on this branch: the fixes for adversarial-review-fixes B1 to B6 are in place and their tests pass, so the requirements above describe current behavior.

Not in this spec: screens, copy, the category mapping for Plaid purchases, Plaid Link and the connection flow, and accessibility and layout rules. Plaid Connection owns the first three. Accessibility and layout belong to a separate design-system spec, still to be written.

## Glossary

- **System**: The Worth It app, including its screens and the Server.
- **Server**: The one small Node app that serves the built screens and the `/api` routes, and holds the Plaid keys.
- **Source**: Where purchases come from for one visitor: Sample or Bank.
- **Sample_Data**: The purchases in `data/sample-transactions.json`.
- **Bank_Available**: True when the Server has Plaid keys and is set to offer Plaid. Otherwise false.
- **Visitor_Session**: The Server's in-memory record for one browser. It holds the chosen Source, the Connection's access token and sync position, and that visitor's purchases, and nothing else. It is found by a random cookie.
- **Connection**: The link between a visitor and one Plaid Sandbox bank, kept on the Server.
- **Masking_Gate**: The one server function every purchase passes through before it leaves the Server.
- **Approved_Fields**: `id`, `store`, `amount`, `date`, `category`, `isRefund`, `needsCategory`, `pending` and `account`, as defined in `.kiro/steering/data-and-privacy.md`.
- **Opaque_Id**: The `id` of a purchase. Made by the Server, stable, and never a Plaid transaction ID.
- **Plaid_Stand_In**: A fake Plaid used by automated tests, in both the Server and the browser. It needs no keys and makes no network call to Plaid.
- **Setup_Record**: What the browser keeps about where a person is in the journey: whether the intro is finished, their spending types and values, the chosen Source, whether the import finished, the pause choice, and how far the first review has gone. It holds no purchases and no secrets.
- **Test_Data**: `design-reference/sample-data.json`. Used by tests and design checks. Never served by the app.

## Requirements

### Requirement 1: Run the app from a fresh clone

**User Story:** As someone reviewing this project, I want one command that runs everything from a fresh clone, so that I can try the app without setup or keys.

#### Acceptance Criteria

1. WHEN a person runs `npm start` in a fresh clone with Node installed and no `.env`, THE System SHALL install dependencies if they are missing, build the screens, start the Server, and work from the Sample_Data with no keys.
2. THE Server SHALL serve the built screens and the `/api` routes from one address, on the port in the `PORT` environment variable, or 3000 when it is not set.
3. THE System SHALL provide `npm run dev` for local work, with the screens reloading on change and `/api` calls reaching the Server.
4. THE System SHALL provide `npm test`, which runs every automated test.
5. THE Server SHALL serve Sample_Data from `data/sample-transactions.json` and SHALL NOT serve Test_Data.

*Carried from: review-and-dashboard R15; getting-started R20.4; data-and-privacy "two sample files".*

### Requirement 2: Let each visitor choose the Source

**User Story:** As the owner, I want the Source chosen inside the app, so that a visitor, not a server setting, decides where purchases come from.

#### Acceptance Criteria

1. THE Server SHALL read `DATA_SOURCE` as a limit on the whole server: `sample` or not set means Bank_Available is false, and `plaid` means Bank_Available is true.
2. THE Server SHALL treat a blank environment variable as not set.
3. WHERE `DATA_SOURCE` is `plaid`, THE System SHALL let each visitor choose Sample or Bank inside the app, and SHALL record the choice in that visitor's Visitor_Session.
4. IF `DATA_SOURCE` is set to a value other than `sample` or `plaid`, THEN THE Server SHALL refuse to start and print a message naming the value and the supported ones, with no secret in it.
5. IF the Plaid environment setting is anything other than `sandbox`, THEN THE Server SHALL refuse to turn on Plaid and print a message that names the setting and says only Sandbox is supported, with no secret in it.
6. WHILE Bank_Available is false, THE Server SHALL start, serve everything else, and SHALL NOT call Plaid.
7. WHILE a visitor's Source is Sample, THE System SHALL NOT contact Plaid for that visitor.
8. THE System SHALL NOT receive any key or secret in order to learn Bank_Available.
9. WHEN the `TRUST_PROXY` environment variable is not set, THE Server SHALL ignore forwarded headers, and WHEN it is set, THE Server SHALL trust exactly the number of proxy hops it names.

*Carried from: getting-started R15.3, R15.10, R20.1 to R20.3, R10.3, R9.3, R8.5; adversarial-review-fixes 2.11 (B5).*

### Requirement 3: Keep keys and tokens on the server

**User Story:** As someone trusting the app, I want secrets to stay where they belong, so that nothing I connect can leak.

#### Acceptance Criteria

1. THE Server SHALL read the Plaid client ID, secret and environment from environment variables only.
2. THE System SHALL include a `.env.example` file listing every environment variable the app reads, each with a blank value and a one-line comment.
3. THE System SHALL keep `.env` and every `.env.*` file except `.env.example` out of git.
4. IF Plaid is turned on and the client ID or secret is missing, THEN THE Server SHALL refuse to start and print a message naming the missing variable, with no value in it.
5. THE System SHALL NOT send a Plaid key, secret or access token to the browser, in a response, a cookie, a URL, a script or an error.
6. THE Server SHALL NOT write any key, token, request body, response body or purchase detail to its logs.
7. WHEN a Plaid call fails, THE Server SHALL log only the error type and error code, and SHALL return only a fixed, safe reason code to the browser.
8. THE System SHALL include a test that fails if a secret-shaped string, or the value of any environment variable the tests set, appears in any Server response, cookie, log line or browser-side code.

*Carried from: getting-started R15.1 to R15.5, R15.7 to R15.9, R15.11; review-and-dashboard R16.8. The rule for Plaid hand-off values (link token and public token) moves to Plaid Connection.*

### Requirement 4: Keep each visitor's data private

**User Story:** As someone using a hosted copy, I want my bank data to be visible only to me, so that other visitors can never see it.

#### Acceptance Criteria

1. WHEN a person first chooses a Source, THE Server SHALL create a Visitor_Session and set a cookie holding a random identifier of at least 128 bits, with `HttpOnly` and `SameSite=Lax`, and `Secure` whenever the page is served over HTTPS.
2. THE Server SHALL answer `/api/purchases` and every Plaid route using only the Visitor_Session found by that cookie.
3. THE Server SHALL NOT accept a session identifier, access token or Item identifier from the request's body, query or headers.
4. IF a request has no cookie or an unknown one, THEN THE Server SHALL answer `/api/purchases` with a fixed reason code meaning no Source is chosen, and no purchases.
5. THE Server SHALL keep each Visitor_Session's access token and purchases in separate records, so that no code path can read another visitor's, and SHALL NOT use another visitor's purchases to answer any request.
6. WHILE the Server is running, THE Server SHALL sweep Visitor_Sessions on a timer, and for each one idle for 24 hours or more, ask Plaid to remove its Connection and then delete the session. THE Server SHALL stop the timer on shutdown.
7. IF a request carries the cookie of a Visitor_Session idle for 24 hours or more, THEN THE Server SHALL treat that session as missing, return no data, and not reset its idle clock.
8. IF a Connection removal fails, THEN THE Server SHALL keep the session or the parked token and retry on the next sweep.
9. IF a sync or a token exchange finishes after the Visitor_Session or ledger that started it has been replaced or deleted, THEN THE Server SHALL discard the result and leave the current state unchanged, and for an exchange SHALL ask Plaid to remove the new Connection.
10. THE Server SHALL keep Visitor_Sessions in memory only, so that a restart ends every Connection.
11. THE Server SHALL cap the number of Visitor_Sessions and rate-limit entries, evict expired entries first, and refuse a new entry rather than grow past the cap.
12. WHEN the app is configured as hosted, THE Server SHALL set `Secure` on the session cookie whether or not the proxy forwards `X-Forwarded-Proto`, and the proxy settings the host must provide SHALL be documented.
13. THE Server SHALL reject a state-changing request that comes from another origin.
14. THE Server SHALL limit how often one visitor can ask for link tokens and fetch purchases.
15. THE System SHALL include a test with two Visitor_Sessions, each with its own Connection, that checks neither can read, change or remove the other's data.

*Carried from: getting-started R16; adversarial-review-fixes 2.1 to 2.3 (B1), 2.9 and 2.10 (B3, B4), 2.12 and 2.13 (B5). Start over (deleting a session on request) moves to Plaid Connection.*

### Requirement 5: Send only approved fields to the browser

**User Story:** As someone sharing real-looking bank data, I want only the details the screens need to reach my browser, so that my personal information stays private.

#### Acceptance Criteria

1. THE Server SHALL pass every purchase, from either Source, through the Masking_Gate before it leaves the Server.
2. THE Masking_Gate SHALL output only the Approved_Fields, and SHALL drop every other field, including Plaid transaction IDs, account IDs, full account numbers, locations, raw Plaid categories, tokens, and fields it has never seen.
3. THE Masking_Gate SHALL output `account` as "••" followed by the last two characters of the account's mask, and no other characters of it.
4. IF a purchase has no account mask, THEN THE Masking_Gate SHALL set `account` to an empty string.
5. THE Masking_Gate SHALL set `isRefund` to true exactly when `amount` is negative, `needsCategory` to true exactly when there is no category, and `pending` to true exactly when the purchase is pending.
6. THE Masking_Gate SHALL take `store` from the merchant name when Plaid has one, and otherwise from the transaction name, and SHALL itself remove every run of four or more digits, limit the result to 40 characters, and use the fallback name when nothing remains.
7. IF a source purchase is missing a required value or has one of the wrong type, THEN THE Masking_Gate SHALL leave that purchase out rather than send a partial one.
8. THE Masking_Gate SHALL check values as well as field names. IF `date` is not strictly `YYYY-MM-DD` and a real calendar date, or `id` is neither an Opaque_Id nor a Sample_Data id, THEN THE Masking_Gate SHALL leave that purchase out.
9. IF `category` is not empty and is not one of the app's category ids, THEN THE Masking_Gate SHALL send an empty category. IF `account` is not "••" followed by two digits, THEN THE Masking_Gate SHALL send an empty `account`.
10. THE System SHALL include a test that feeds the Masking_Gate messy Plaid-shaped data, including account IDs, full account numbers, locations, raw Plaid categories, tokens, pending items, refunds, missing categories and unknown fields, and checks that only the Approved_Fields come out.

*Carried from: review-and-dashboard R16; getting-started R17.1 to R17.4, R17.8 to R17.10; adversarial-review-fixes 2.4 to 2.8 (B2).*

### Requirement 6: Keep each purchase's id stable

**User Story:** As someone who rated a purchase, I want my rating to stay with that purchase, so that it is never lost when the bank updates it.

#### Acceptance Criteria

1. THE Server SHALL give every purchase an Opaque_Id, and SHALL NOT use a Plaid transaction ID as `id`.
2. THE Server SHALL keep each purchase's Opaque_Id the same between requests.
3. WHEN a pending purchase posts and its Plaid transaction ID changes, whether in the same sync or a later one, THE Server SHALL keep the same Opaque_Id and the same place in the order.
4. THE System SHALL include a test that checks Opaque_Id continuity across a pending purchase that posts with a new Plaid transaction ID.

*Carried from: review-and-dashboard R16.5; data-and-privacy rule 3; adversarial-review-fixes 2.14 and 3.8 (B6); the ledger id-continuity tests.*

### Requirement 7: Answer the screens in one shape

**User Story:** As a screen, I want the same answer whatever the Source, so that I never need to know where purchases came from.

#### Acceptance Criteria

1. THE Server SHALL answer `/api/config` with only `{ "bankAvailable": boolean }`.
2. THE Server SHALL answer `/api/purchases` from the Source of the visitor's Visitor_Session, in the form `{ "purchases": [...] }`, whatever the Source.
3. THE screens SHALL treat the answer "no Source is chosen" as a state of its own and not as a load failure.

*Carried from: getting-started R20.5, R20.6, R20.9; review-and-dashboard R16.1. Loading and failure screens move to the journey specs.*

### Requirement 8: Test without Plaid

**User Story:** As a developer, I want every Plaid case tested without keys, so that the tests run anywhere and never touch a real bank.

#### Acceptance Criteria

1. THE System SHALL provide a Plaid_Stand_In for the Server's Plaid calls and another for the browser's Plaid window.
2. WHEN `npm test` runs, THE System SHALL run every automated test without Plaid keys, without reading `.env`, and without a network call to Plaid.
3. IF a test would call Plaid's network address, THEN THE System SHALL fail that test with a clear message.

*Carried from: getting-started R19.1 to R19.3. The list of cases each stand-in must play moves to Plaid Connection.*

### Requirement 9: Start where the person left off

**User Story:** As a returning person, I want the app to open where I stopped, so that I never repeat a step or get lost.

#### Acceptance Criteria

1. THE System SHALL keep a Setup_Record in the browser, and SHALL NOT put purchases, tokens or any secret in it.
2. WHEN the app opens, THE System SHALL choose the first screen from the Setup_Record, using the first rule below that applies:
   1. No record, or the intro is not finished: the first Welcome screen (1.1).
   2. A spending-types or values pick is not yet complete: the first Onboarding screen whose pick is not complete.
   3. No Source is chosen: the Connect screen (3.1).
   4. A Source is chosen and the import has not finished: the importing screen (4.1), resuming the import.
   5. The import finished and the first review has not started: the count screen (4.2).
   6. The first review has started and is not finished: the first review, at the purchase where the person stopped.
   7. The first review is finished: the dashboard (5.1).
3. IF the Setup_Record is missing, damaged or has an unknown version, THEN THE System SHALL treat the person as new and show screen 1.1, without an error message, and SHALL NOT delete saved ratings.
4. IF the Setup_Record says the Source is Bank and the Server answers that no Source is chosen, because it restarted or the session expired, THEN THE System SHALL show the Connect screen (3.1) with a plain notice that the bank connection ended and an offer to connect again, and SHALL keep the person's picks and ratings.
5. THE System SHALL treat setup as finished once a Source is chosen and the import has finished.
6. EACH journey spec SHALL state only its own entry and exit screens and SHALL NOT repeat these rules.

*Carried from: getting-started R1 (start in the right place), reworded for the six journey specs. Criterion 4 comes from `.kiro/steering/architecture.md` (hosting).*

## Open questions

These need your decision before design and tasks.

1. **Category mapping and "income, transfers and card payments left out."** I put them in Plaid Connection, because they are about Plaid data. Rule 5.6 above keeps the store-name rule here, because the gate applies it. Confirm.
2. **Accessibility and layout rules** (old getting-started R18 and review-and-dashboard R18). I left them out and suggested a separate design-system spec. Confirm, or fold them in here.
3. **Start over.** Deleting a session on request touches sessions (here) and the screen 3.8 flow (Plaid Connection). I put it in Plaid Connection and kept only the 24-hour expiry here.
4. **The client-date rule (B10)** and the contrast, arrow-key and raw-hex fixes (B7 to B9) are screen behavior, so they are not here. I'd carry them into the Reviews, Dashboard and design-system specs.
5. **Your walkthrough changes to Foundations.** None are applied yet. Anything about the approved fields, sessions or `DATA_SOURCE` should come in now, since it ripples into every journey spec.
