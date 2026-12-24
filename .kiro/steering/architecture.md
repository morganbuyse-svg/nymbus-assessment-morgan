---
inclusion: always
---
# Architecture

One small server with a swappable data source. Plain version: the screens are the dining room, the server is the kitchen, and Plaid is a supplier who only delivers to the kitchen's back door.

## Goals

- Runs from a fresh clone with sample data and no keys.
- Plaid can be added later without rewriting the screens.
- Plaid secrets stay on the server. Personal details are masked before they reach the browser.
- Easy to host as a demo.

## The pieces

| Piece | What it does |
|---|---|
| Screens (browser) | React with Vite, in TypeScript. They only ask our server for purchases and accounts. They never know where the data came from. |
| Server | One small Node app. Serves the built screens and a few `/api` routes. Holds the Plaid keys, read from environment variables. |
| Data source | A switch: `DATA_SOURCE=sample` (the default, no keys) or `DATA_SOURCE=plaid` (Plaid Sandbox). Both return the same shape. |
| Masking gate | One function every purchase passes through before it leaves the server. See `data-and-privacy.md`. |
| Ratings | Kept in the browser for now. The server stores no personal data. |

## How the data flows

```
Sample mode:  data/sample-transactions.json ─┐
                                             ├─► Masking gate ─► /api ─► Screens
Plaid mode:   Plaid Sandbox ─────────────────┘   (approved fields only)
              ▲
        keys and tokens live here, on the server only
```

1. The screens ask `/api/purchases`.
2. The server asks the active data source.
3. The masking gate keeps the approved fields and drops everything else.
4. The screens get clean purchases.

Adding Plaid means writing one new data source and flipping the switch. The screens don't change.

## Framework choice

Use React with Vite (start with `npm create vite@latest`). React is the most common choice for interactive screens like swipe cards, with plenty of help available, and Vite starts a new project with one command and gives a fast local preview.

## Hosting

One app on one host (for example Render or Fly). The demo runs in sample mode with no keys. If Plaid keys are ever added, they go in the host's settings page, never in the repo.

## Biggest risk

Real Plaid data will not look like the sample data. It has odd store names, pending items, refunds, missing categories and extra fields such as account numbers and locations. The masking gate therefore uses an approved list, so unknown fields are dropped by default. A test must feed it messy Plaid-shaped data and check that nothing extra comes out.
