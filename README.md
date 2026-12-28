# Worth It

A personal finance app that asks one question about each purchase: **was it worth it to you?**

> **Status:** the specs are written. The app is being built. Anything marked **TODO** is not built or not confirmed yet, and gets checked at the end.

## The problem, and who it's for

Someone spends more than they'd like and wants to get serious about their finances. It's hard for an app to guess which purchases are a choice, and looking back at spending can feel dreadful or punitive.

The target is a New York City tech employee with no kids and a generous spending budget. They adopt new tech easily and like interactive, emotional experiences. None of this has been tested with real people yet (see `docs/product-context.md`, "Assumptions").

**What it does:** a short intro, then you say what you value and which spending is a choice for you. You bring in purchases from sample data or a Plaid test bank, then swipe through five at a time: worth it, not worth it, or leave out. A dashboard shows your worth-it rate and what you'd happily spend again. It never scolds: "not worth it" is lavender, never red, and never called "wasted".

## Run it

**TODO: confirm every command below once the app is built.**

### With sample data (no keys, no account)

```sh
npm start
```

**TODO.** This installs what's missing, builds the screens and starts one server (port 3000, or `PORT`). Choose "Try sample data" on the last setup screen. The sample is a cleaned copy of Plaid Sandbox transactions in `data/sample-transactions.json`.

### With Plaid Sandbox

**TODO.**

1. Copy `.env.example` to `.env` and fill in your own Plaid Sandbox keys. Never commit `.env`.
2. Set `DATA_SOURCE=plaid`, `PLAID_ENV=sandbox`, `PLAID_CLIENT_ID` and `PLAID_SECRET`.
3. Run `npm start`, then choose "Choose my bank".
4. In Plaid's window, pick **First Platypus Bank** and log in as `user_yuppie` with `pass_good`. Plaid's [test credentials page](https://plaid.com/docs/sandbox/test-credentials/) lists `user_yuppie` as a persona user with realistic transaction history and says to use a non-OAuth bank like this one. Any non-blank password works for the transaction test users. If that user doesn't work, `user_good` with `pass_good` is Plaid's basic test login. These are public test values, not secrets. **TODO: confirm this works in the app.**

Only Sandbox is supported. The server refuses to start with any other Plaid environment.

### Hosting behind a proxy
For a hosted copy, set these in the host's settings page (never in the repo):
- `TRUST_PROXY=1` trusts one proxy hop, so the new-session limit sees each visitor's real address. Use a whole number from 1 to 10 that matches the number of proxies in front of the app. Unset (the default) ignores forwarded headers, which is right when nothing sits in front.
- `HOSTED=true` always sets `Secure` on the session cookie, even if the proxy doesn't forward `X-Forwarded-Proto`.
- The proxy must set `X-Forwarded-For` itself, replacing any value the visitor sent. If it passes a visitor's header through, the limit can be dodged.
- The server holds at most 10,000 sessions (`MAX_SESSIONS`) and 10,000 limiter keys per limiter. When full it answers 503 `{ "reason": "busy" }` for new visitors and keeps existing ones.

### Tests

**TODO:** `npm test`. Tests use a stand-in for Plaid, so they need no keys and make no network calls to Plaid.

## How Plaid serves the product

Plaid is the supplier, and it only delivers to the server.

1. The browser asks our server for a short-lived link token.
2. Plaid's own window opens. The person logs in there. The app never sees or asks for a bank login.
3. The window hands back a one-time token. The server swaps it for an access token and keeps that token in memory, tied to that one visitor.
4. The server pulls purchases with Plaid's transaction sync, maps Plaid's categories to ours (`docs/plaid-category-rules.md`), and sends the browser only an approved list of fields. Account numbers show as ••42.
5. "Start over" asks Plaid to remove the connection, then clears everything.

Keys and access tokens never reach the browser, the logs or this repo. On a hosted copy, one visitor can never see another's data. Details: `.kiro/steering/architecture.md`, `.kiro/steering/data-and-privacy.md`.

## My decisions, and why

Quotes are from `docs/requirements.md` and `docs/ai-log/`. **TODO** means I haven't stated a reason yet.

| Decision | Reason |
|---|---|
| People choose what's discretionary. The app doesn't assume | It's hard for an app to assume which purchases are a choice |
| Custom categories wait for a later version | "the MVP needs to be constrained to the key parts of the experience; onboarding, a plaid connection, accurate categories, interactive classification, and a list of transactions retrieved" |
| Every swipe has a button, an arrow key and undo | "Accessibility is key." |
| No Skip on the first review | "the dashboard is about what was worth it to you, so it needs your judgments first" |
| Leave-outs don't count toward the five ratings | "The gauge should only show a rate based on purchases someone actually judged." |
| Leaving out covers one purchase only | "the same store can be worth it one time and not the next, so people should judge each purchase" |
| First review: newest purchase from five different categories | "three subscriptions in a row is a weak first impression, and variety shows what the app does" |
| Plaid income, transfers and card payments stay out of every total | "the app is about choices, not every movement of money" |
| Ask once when Plaid gives no category or low confidence | "better to check once than wrongly assume, particularly if it's a recurring charge" |
| Plaid Sandbox is in this version | "a Plaid connection is a key part of the experience" |
| Sample data is a cleaned file in the repo | "anyone who clones this repo needs to run the app without keys" |
| Two sample files, never mixed | "so we never mix the two" |
| Review and dashboard are built before Plaid | "the review and dashboard are the heart of the idea, so I want them working before I connect Plaid" |
| Phone layout, centered on a computer | "people will use this on their phones, but someone reviewing it may open it on a computer" |
| Made-up rows only in tests, never in the Plaid sample | "made-up rows in the Plaid sample would make it look like Plaid sent them" |
| Back from a later review keeps your ratings | "nobody should be locked out of a dashboard they've already earned" |
| Tab bar hidden until Spending and All exist | "nothing on screen should lead nowhere" |
| Kind copy when nothing was worth it | "$0 you'd happily spend again" "isn't kind" |
| Slow-bank, no-purchases and start-over screens join this version | "once Plaid is real, a slow or empty bank can happen, and nobody should get stuck" |
| Spending and All tabs, changing a category and manage bank wait for the next version | "I want the main experience working well before I add more" |
| Log every prompt, change and decision | Anyone reading the repo can see how we worked together, as it happened |
| The rate shows only after five ratings | TODO: reason |
| Ratings stay in the browser for now | TODO: reason |
| React with Vite for the screens | TODO: reason |
| "Choose my bank" with no keys shows a notice and points to sample data | TODO: reason |
| Settings button on the dashboard opens "Change my values", "Change my spending types" and "Start over" | TODO: reason |
| Changing spending types later keeps existing ratings | TODO: reason |
| A bank with nothing from the last 7 days shows screen 25 as designed | TODO: reason |
| Work stays local, and I approve every commit and do every push | TODO: reason |
| Working name "Worth It", placeholder icons | TODO: reason |

Smaller choices Kiro made, such as time limits, one bank connection per visitor and 24-hour session expiry, are marked as Kiro's in `docs/requirements.md`.

## How I used AI

- **Kiro built it.** I work spec first: requirements, then design, then tasks, then code. The specs are in `.kiro/specs/` (`review-and-dashboard` and `getting-started`). I approve each stage before the next starts.
- **Claude helped with the wireframes and my prompts.** The wireframes became `design-reference/`, and the first epics came out of that work (`docs/epics.md`).
- **Every prompt is logged.** Kiro hooks write `docs/ai-log/YYYY-MM-DD.md` with my exact prompts, what changed (file names and a one-line summary, never contents) and the decisions with my reasons. A reason I didn't give is logged as "not stated", never invented. Secrets are replaced with `[REDACTED: secret]`.
- **I decide, Kiro recommends.** Kiro asks one multiple-choice question at a time with its recommendation first, and runs a secret scan before any commit.

## Known limits

**TODO: check this list against the finished app.**

- Purchases with no category, or a low-confidence one, are skipped by the review, and nobody is asked about them yet. "Needs a category" comes in the next version.
- A bank with purchases but none from the last 7 days shows screen 25 ("Nothing from this week yet"), and you can't go on to review older purchases yet.
- The values you pick on screen 05 are saved and shown back, but nothing else uses them yet.
- Plaid Sandbox only. OAuth banks aren't supported.
- Bank connections live in server memory, so a restart ends them. The app says so and offers to connect again.
- Ratings live in this browser only. There are no app accounts or logins.
- The server-not-answering screen (26) reuses the picture from screen 21 and has no picture of its own yet. Icons are placeholders, and the final name isn't chosen.
- Phone layout only. On a computer it's a centered phone-width column.

## What's next

- The full list of purchases behind "All transactions" (every purchase, grouped by week)
- Changing spending types or values after onboarding. For now, people change them by starting over
- A details page for "Your values" showing whether your spending matches them
- A Spending page (ring chart by category), or bottom tabs to reach it
- Changing a purchase's category, making custom categories, and asking once for "Needs a category"
- Managing connected banks (18), including the "needs a fresh login" state (23)
- CSV export
- Leaving out every purchase from a store
- Final app name and icon set

## Repo map

| Path | What it is |
|---|---|
| `docs/product-context.md` | Problem, audience, assumptions, scope, privacy rules and open questions |
| `docs/epics.md` | The requirements, and which spec covers each one |
| `docs/requirements.md` | The decided requirements, the build order and the owner's reasons |
| `docs/plaid-category-rules.md` | How Plaid's categories map to the app's |
| `.kiro/specs/` | The Kiro specs: requirements, design and tasks for each one |
| `docs/ai-log/` | The running log of how we worked together |
| `design-reference/` | The wireframed design: tokens, motion, helpers, sample data, screen specs and pictures. Start with `START-HERE.md` |
| `.kiro/steering/` | Rules that guide every Kiro chat: design system, working style, architecture, data and privacy |
| `.kiro/hooks/`, `.kiro/scripts/` | The hooks that write the AI log, and the secret scan |
| `data/` | The cleaned sample purchases |

## Secrets

Secrets never go in this repo, the logs or chat. Plaid keys and tokens stay on the server. Use Plaid Sandbox or made-up data only. Before committing, run:

```sh
.kiro/scripts/scan-secrets.sh
```
