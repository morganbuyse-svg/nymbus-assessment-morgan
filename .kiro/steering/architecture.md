---
inclusion: always
---
# Architecture

One small server with two data sources, and a visitor who picks between them inside the app. Plain version: the screens are the dining room, the server is the kitchen, and Plaid is a supplier who only delivers to the kitchen's back door. Each visitor gets their own tray, and nobody can reach another's.

## Goals

- Runs from a fresh clone with sample data and no keys.
- People choose sample data or a bank inside the app. A server setting alone can't decide it.
- Plaid secrets stay on the server. Personal details are masked before they reach the browser.
- One visitor can never see another visitor's bank data.
- Easy to host as a demo.

## The pieces

| Piece | What it does |
|---|---|
| Screens (browser) | React with Vite, in TypeScript. They only ask our server for purchases and for whether a bank is offered. They never know where the data came from. |
| Server | One small Node app. Serves the built screens and a few `/api` routes. Holds the Plaid keys, read from environment variables. |
| Server limit | `DATA_SOURCE=sample` (the default, no keys): only sample data is offered. `DATA_SOURCE=plaid` (Plaid Sandbox only): each visitor can choose sample data or a bank. Blank means not set. |
| Visitor session | One in-memory record per browser, found by a random HttpOnly cookie. It holds the visitor's chosen source, their Plaid access token and sync position, and their purchases. It ends after 24 idle hours, and ending it removes the bank connection at Plaid. |
| Data sources | Sample (`data/sample-transactions.json`) and Plaid Sandbox. Both return the same shape. |
| Masking gate | One function every purchase passes through before it leaves the server. See `data-and-privacy.md`. |
| Ratings and picks | Kept in the browser. The server stores no ratings and no picks. |

## How the data flows

```
Sample choice:  data/sample-transactions.json ─┐
                                               ├─► Masking gate ─► /api ─► Screens
Bank choice:    Plaid Sandbox ─────────────────┘   (approved fields only)
                ▲
          keys and tokens live here, on the server only
          each visitor's token and purchases sit in their own session
```

1. The screens ask `/api/config` whether a bank is offered. If not, "Choose my bank" shows a short notice and points to sample data.
2. The visitor picks "Try sample data" or "Choose my bank". The server records the choice in their session.
3. The screens ask `/api/purchases`. The server answers from that visitor's session and source only.
4. The masking gate keeps the approved fields and drops everything else.
5. The screens get clean purchases.

Plaid's window (Link) opens in the browser. The server makes a short-lived link token for it and swaps the public token it returns for an access token. The access token never leaves the server. "Start over" asks Plaid to remove the connection, deletes the session, and clears the browser.

## Framework choice

Use React with Vite (start with `npm create vite@latest`). React is the most common choice for interactive screens like swipe cards, with plenty of help available, and Vite starts a new project with one command and gives a fast local preview.

## Hosting

One app on one host (for example Render or Fly). With `DATA_SOURCE=plaid` (Plaid Sandbox only), the hosted link offers the Plaid Sandbox test bank as well as sample data. With `DATA_SOURCE` unset, only sample data is offered and no keys are needed. Plaid keys go in the host's settings page, never in the repo. A server restart ends bank connections, because sessions live in memory. The app says so and offers to connect again.

## Biggest risk

Real Plaid data will not look like the sample data. It has odd store names, pending items, refunds, missing categories and extra fields such as account numbers and locations. The masking gate therefore uses an approved list, so unknown fields are dropped by default. A test must feed it messy Plaid-shaped data and check that nothing extra comes out.

Second risk: on a hosted copy, mixing up two visitors. Every Plaid and purchases route reads only the session found by the cookie, and a test with two sessions checks they can't touch each other.
