---
inclusion: always
---
# Data and privacy

Which data the app uses, and exactly what may reach the browser.

## Two sample files, never mixed

| File | Used for |
|---|---|
| `data/sample-transactions.json` | The running app in sample mode. A cleaned copy of Plaid Sandbox transactions. |
| `design-reference/sample-data.json` | Tests, and matching the screen pictures in the designs. Never served by the app. |

Keeping them apart means a test or a design check can never be confused with what the app shows.

## The approved list

The masking gate lets only these fields through. Anything else is dropped, including fields it has never seen.

| Field | Notes |
|---|---|
| `id` | An opaque purchase ID made by the server. It is stable, so a rating stays with the right purchase. It is never a Plaid transaction ID. |
| `store` | Store name. |
| `amount` | Positive is money spent. |
| `date` | Purchase date. |
| `category` | The app's category, or empty if none. |
| `isRefund` | True when the amount is negative. Refunds are never put up for review. |
| `needsCategory` | True when there is no category yet. |
| `pending` | True while the purchase is pending. Pending purchases are never in a total. |
| `account` | Shown only as ••42 (last two digits). |

Not on the list, so never sent to the browser: Plaid IDs, tokens, account IDs, full account numbers, locations, raw Plaid categories, and anything else Plaid returns.

## Rules

1. Plaid keys and tokens live in environment variables on the server. They never appear in the repo, logs, chat or browser.
2. Use Plaid Sandbox or made-up data only.
3. When a pending purchase posts, its Plaid ID can change. The server must keep the opaque `id` the same so the rating is not lost.
4. A test feeds the masking gate messy Plaid-shaped data and checks that only approved fields come out.
