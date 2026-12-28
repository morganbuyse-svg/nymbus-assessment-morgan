# Bugfix Requirements Document

## Introduction

An adversarial review of `main` found ten defects (B1 to B10 in `docs/bug-fixer-handoff.md`). None is caught by the existing 647 tests. Six are in the server and data layer (sessions, the masking gate, sync, exchange, proxy and cookie settings, and pending-to-posted ids). Three are in the screens (contrast, arrow keys, raw hex values). One is the date used for "last week".

Owner decisions recorded for this spec:

- B5: `trust proxy` is off by default and set through an environment variable.
- B7: the dining token is lightened slightly so `--ink` text reaches 4.5:1. The new value is shown to the owner before it is applied.
- B10: the browser sends its local date with the request. The server falls back to UTC when it is missing or invalid.

The reviewer's line numbers have not been re-checked. Each defect is confirmed with a failing test before any fix.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN a session has been idle for more than 24 hours and the server is running THEN the system never sweeps it, so the session and its Plaid Item stay alive (B1)
1.2 WHEN a request arrives with the cookie of a session idle for more than 24 hours THEN the system returns that session, resets its idle clock and serves its data (B1)
1.3 WHEN an Item removal fails and its token is parked on the retry list THEN the system never retries it, because nothing calls the sweep (B1)
1.4 WHEN a purchase has a `date` such as `2026-12-24 acct 123456789 John Smith` THEN the system lets it through the masking gate unchanged, because only the prefix is checked (B2)
1.5 WHEN a purchase has a `category` such as `FOOD_AND_DRINK_COFFEE` or `<img src=x>` THEN the system lets it through the masking gate, because any string is accepted (B2)
1.6 WHEN a purchase has an `id` in Plaid's format such as `txn_PLAIDRAWID` THEN the system lets it through the masking gate (B2)
1.7 WHEN a purchase has an `account` such as `••ab` THEN the system lets it through the masking gate, because the digits are not checked (B2)
1.8 WHEN a `store` is longer than 40 characters or contains a run of four or more digits and does not come from the adapter THEN the system lets it through the masking gate, because those rules live only in the adapter (B2)
1.9 WHEN the visitor reconnects a bank or switches to sample data while a sync is waiting on Plaid THEN the system applies the finished sync to whichever ledger is current, so bank purchases can appear in the new ledger (B3)
1.10 WHEN the visitor starts over while a public-token exchange is waiting on Plaid THEN the system stores the new access token on the deleted session and never removes that Item at Plaid (B4)
1.11 WHEN a client sends a forged `X-Forwarded-For` header THEN the system trusts one proxy hop regardless of the real setup, so the new-session limit can be bypassed (B5)
1.12 WHEN many sessions or limiter keys are created THEN the system keeps all of them in memory with no cap and no eviction of expired entries (B5)
1.13 WHEN the host's proxy does not forward `X-Forwarded-Proto` THEN the system sets the session cookie without the `Secure` flag on a hosted copy (B5)
1.14 WHEN Plaid removes a pending purchase in one sync and adds the posted row, carrying `pending_transaction_id`, in a later sync THEN the system gives the posted row a new opaque `id`, and its rating is orphaned (B6)
1.15 WHEN `--ink` text is drawn on `--category-dining` THEN the contrast is 4.48:1 and the test suite allow-lists it as an exception (B7)
1.16 WHEN ArrowLeft, ArrowRight, ArrowUp or ArrowDown is pressed while an unrelated button, link or other control has focus THEN the system rates the current card (B8)
1.17 WHEN `src/` is searched for raw hex values THEN the system has them in `ProblemScreen.tsx` and `import-screens.css` where tokens exist (B9)
1.18 WHEN a visitor loads purchases on a US evening, after midnight UTC THEN the system computes today in UTC, and the "last week" window shifts by one day (B10)

### Expected Behavior (Correct)

2.1 WHEN the server is running THEN the system SHALL sweep sessions on a timer, remove the Plaid Item of each session idle for 24 hours or more, delete the session, and stop the timer on shutdown (B1)
2.2 WHEN a request arrives with the cookie of a session idle for 24 hours or more THEN the system SHALL treat the session as missing, return no data and not reset its idle clock (B1)
2.3 WHEN a sweep runs THEN the system SHALL retry every parked Item removal, and a removal that fails again SHALL stay parked for the next sweep (B1)
2.4 WHEN a purchase `date` is not strictly `YYYY-MM-DD` and a real calendar date THEN the system SHALL keep it out of the output (B2)
2.5 WHEN a purchase `category` is not one of the app's known category ids and is not empty THEN the system SHALL keep it out of the output or replace it with an empty category (B2)
2.6 WHEN a purchase `id` is not in the server-made opaque format THEN the system SHALL keep the purchase out of the output (B2)
2.7 WHEN an `account` is not `••` followed by two digits THEN the system SHALL output an empty account (B2)
2.8 WHEN a `store` reaches the gate THEN the system SHALL enforce the 40-character limit and drop tokens with a run of four or more digits in the gate itself, using the fallback name when nothing remains (B2)
2.9 WHEN a sync finishes after the ledger that started it has been replaced THEN the system SHALL discard the result and leave the current ledger and cursor unchanged (B3)
2.10 WHEN an exchange finishes after the session has been deleted THEN the system SHALL remove the new Item at Plaid, log only the Plaid error type and code if that removal fails, and report that nothing was connected (B4)
2.11 WHEN the `TRUST_PROXY` environment variable is unset THEN the system SHALL ignore forwarded headers, and WHEN it is set THEN the system SHALL trust exactly the number of hops it names (B5)
2.12 WHEN the session store or a limiter reaches its cap THEN the system SHALL evict expired entries first, and SHALL refuse a new entry rather than grow past the cap (B5)
2.13 WHEN a hosted copy sets the session cookie THEN the system SHALL set `Secure` whenever the app is configured as hosted, whether or not the proxy forwards `X-Forwarded-Proto`, and the proxy settings the host must provide SHALL be documented (B5)
2.14 WHEN a posted row's `pending_transaction_id` matches a pending purchase removed in an earlier sync THEN the system SHALL give the posted row the same opaque `id` and the same place in the order (B6)
2.15 WHEN `--ink` text is drawn on `--category-dining` THEN the contrast SHALL be at least 4.5:1, with the dining token lightened by the smallest amount that passes, and the allow-list entry SHALL be removed (B7)
2.16 WHEN an arrow key is pressed while focus is on a button, link or other interactive control outside the card area THEN the system SHALL NOT rate the card, and WHEN it is pressed from the card or the page body THEN the system SHALL rate the card (B8)
2.17 WHEN `src/` is searched for raw hex values THEN the system SHALL find none in the files listed for B9, each replaced by its matching token, and any value with no matching token SHALL be reported instead of invented (B9)
2.18 WHEN the browser sends its local date as `YYYY-MM-DD` and it is within one day of server time THEN the system SHALL use it as today, and WHEN it is missing or invalid THEN the system SHALL fall back to UTC (B10)

### Unchanged Behavior (Regression Prevention)

3.1 WHEN a session is active (idle for less than 24 hours) THEN the system SHALL CONTINUE TO serve its data and refresh its idle clock
3.2 WHEN the visitor starts over THEN the system SHALL CONTINUE TO remove every Item, delete the session and clear the cookie, and a failed removal SHALL CONTINUE TO keep the session so it can be retried
3.3 WHEN purchases pass the gate with valid values THEN the system SHALL CONTINUE TO output exactly the approved fields, and unknown fields SHALL CONTINUE TO be dropped
3.4 WHEN sample data is used THEN the system SHALL CONTINUE TO keep the sample ids from `data/sample-transactions.json` and pass them through the gate
3.5 WHEN a sync completes for the ledger that started it THEN the system SHALL CONTINUE TO apply the purchases and the new cursor together
3.6 WHEN the same public token is exchanged twice, or twice at once THEN the system SHALL CONTINUE TO make one exchange call and replace the earlier Item
3.7 WHEN a visitor stays under the limits THEN the system SHALL CONTINUE TO allow new sessions and requests, and `DATA_SOURCE=sample` SHALL CONTINUE TO run with no keys
3.8 WHEN a pending purchase posts in the same batch as its removal THEN the system SHALL CONTINUE TO keep the same opaque `id` and place in the order
3.9 WHEN a ledger has duplicate batches applied THEN the system SHALL CONTINUE TO produce the same result
3.10 WHEN text is drawn on any other color pair THEN the system SHALL CONTINUE TO pass the contrast test, and the dining color SHALL CONTINUE TO read as the system blue
3.11 WHEN focus is in a text input or an open dialog THEN the system SHALL CONTINUE TO ignore rating keys, and the buttons SHALL CONTINUE TO rate on click and keyboard activation
3.12 WHEN the screens are rendered THEN the system SHALL CONTINUE TO look the same, with no visual change from the token swaps
3.13 WHEN the browser sends no date, as sample mode does with its fixed demo "today" THEN the system SHALL CONTINUE TO return the sample source's own date
