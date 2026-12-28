# Worth It

A personal finance app that asks one question about each purchase: **was it worth it to you?**

<p>
  <img src="design-reference/screens/1.1-welcome-opening-screen.png" width="180" alt="Design for the welcome screen">
  <img src="design-reference/screens/2.1-onboarding-choose-spending-types.png" width="180" alt="Design for choosing which spending feels like a choice">
  <img src="design-reference/screens/4.3-first-review-rate-a-purchase.png" width="180" alt="Design for rating a purchase">
  <img src="design-reference/screens/5.1-dashboard-main-view.png" width="180" alt="Design for the dashboard">
</p>

*These are the designs the app is built to match.*

- **Live demo:** https://nymbus-assessment-morgan-production.up.railway.app. Choose **Try sample data**, or connect First Platypus Bank as Plaid's test user, `user_yuppie`, with the password `pass_good`. The [full steps](#with-a-plaid-test-bank) are below.
- **See how it was made:** the specs are in [`.kiro/specs/`](.kiro/specs/), and my prompts and decisions are in [`docs/ai-log/`](docs/ai-log/)

## The problem, and who it's for

Someone spends more than they'd like and wants to get serious about their finances. It's hard for an app to guess which purchases are a choice, and looking back at spending can feel dreadful or punitive.

I designed it for the "yuppie" profile: a young New York City professional in tech, with no kids and a generous spending budget, who adopts new tech easily and likes interactive, emotional experiences. Plaid's `user_yuppie` test account fits that person well, so the sample purchases come from it.

I haven't tested it with real people yet, so these are still assumptions:

- People can judge a purchase with one quick swipe, without a longer survey.
- Five purchases are enough to see the point of the app.
- People will connect a bank if the app is read-only, masks their details and lets them delete everything.
- Seeing what was worth it will change how someone spends next time.

The full list is in [`docs/product-context.md`](docs/product-context.md).

## What it does

1. **Welcome:** three short screens on the idea.
2. **Onboarding:** choose which spending feels like a choice, then what feels the most rewarding.
3. **Connect:** link a Plaid test bank, or try sample data.
4. **Review:** swipe through purchases. Each one is worth it, not worth it, or left out.
5. **Dashboard:** see how much of your spending was worth it, by total and by category, then keep rating.

On an iPad or a desktop, the app shows inside a simple phone frame on a light neutral background. It is the real app in an iframe, 390 by 844, scaled down to fit short windows. Phones, including a phone held sideways, get the plain app.

It never scolds. "Not worth it" is lavender, never red, and nothing is called wasted.

### Edge cases it handles

**Connecting a bank**

- **Someone closes Plaid early:** nothing is imported, and they can pick up again.
- **The bank or login fails:** they can try again or switch to sample data.
- **The bank is slow:** after 30 seconds, the app says they're connected and offers to check again without a new login.
- **There were no purchases this week:** they can check again or connect a different bank.
- **The app's server can't be reached:** nothing is lost, and "Try again" repeats the step that failed.
- **The bank needs a fresh login later:** a card on the dashboard asks for it. Ratings are safe, and the rest keeps working.
- **There are no Plaid keys in this copy:** a short note points to sample data.
- **A pending purchase posts with a new ID:** its rating stays with it.
- **Deleting everything fails partway:** the app says what was and wasn't removed, and lets them try again.

**Dashboard**

- **There are no ratings yet:** an empty ring and "Start rating" show instead of zeros.
- **There's only one rating:** the worth-it rate shows right away.
- **Nothing was worth it:** it shows 0% and $0.00, with no scolding.
- **There are more than seven categories:** the seven biggest show, and the rest go into "Everything else".
- **A rating is changed, cleared or left out:** the ring, totals and list update together.
- **There's nothing left to rate:** the "Keep rating" banner goes away.
- **A purchase is pending or refunded:** it's left out of every total.

## Run it

You need Node 20.12 or newer.

### With sample data (no keys, no account)

```sh
npm start
```

This installs what's missing, builds the screens and starts one server at http://localhost:3000. On the Connect screen, choose **Try sample data**. The purchases are a cleaned copy of Plaid Sandbox transactions.

### With a Plaid test bank

1. Copy `.env.example` to `.env`. Never commit `.env`.
2. Set `DATA_SOURCE=plaid`, `PLAID_ENV=sandbox`, and your own Sandbox `PLAID_CLIENT_ID` and `PLAID_SECRET`.
3. Run `npm start`, and choose **Choose my bank** on the Connect screen.
4. In Plaid's window, skip the phone number step if it lets you. If it needs one, use the test number `415-555-0010` and the code `123456`.
5. Pick **First Platypus Bank** and log in as `user_yuppie` with the password `pass_good`. These are Plaid's [public test logins](https://plaid.com/docs/sandbox/test-credentials/), not secrets.

Only Sandbox is supported. The server won't start with any other Plaid environment.

### Tests

```sh
npm test          # needs no keys, and never calls Plaid
npm run visual    # compares the built screens with the designs (needs Chrome)
```

## How Plaid fits in

People need to trust an app before they connect a bank, so the bank connection stays on the server.

1. The browser asks our server for a short-lived link token.
2. Plaid's own window opens, and the person logs in there. The app never sees or asks for a bank login.
3. The server swaps Plaid's one-time token for an access token, and keeps it in memory for that visitor only.
4. The server sorts the purchases into the app's spending types and sends the browser an approved list of fields. Anything not on the list is dropped. Account numbers show only their last two digits.
5. "Start over" asks Plaid to end the connection, then clears everything.

Keys and access tokens never reach the browser, the logs or this repo. More detail: [architecture](.kiro/steering/architecture.md), [data and privacy](.kiro/steering/data-and-privacy.md) and [category rules](docs/plaid-category-rules.md).

## Why I rebuilt it

I built a first version, then used it from start to finish and took notes. The bones were good, but the visuals had drifted from my designs and a few moments broke UX best practices. So I changed the product and how I wrote the specs. That took longer than the suggested time, and it's a much better app for it.

| What I noticed | What I changed |
|---|---|
| Colors, tiles, icons and padding kept changing from screen to screen | A design system spec comes first, and screens are compared with their designs |
| The start felt redundant | Three short welcome screens, then three setup steps with a progress bar |
| The dashboard kept asking for five ratings, even if you didn't have five purchases | Stats show from the first rating |
| The first review was all subscriptions | It picks recent, varied purchases, and gives a quick hint on how to swipe |
| Later reviews came in sets of five | You can keep rating for as long as you like, back into past months |
| Two long specs covered many screens each | One spec for each part of the journey |

The first version's specs are in [`.kiro/specs-archive/`](.kiro/specs-archive/).

## Decisions, and why

Text in quotes comes from my prompts and answers in the [AI log](docs/ai-log/).

| Decision | Why |
|---|---|
| People choose which spending is a choice | It's hard for an app to assume which purchases are discretionary |
| Every swipe also has a button and a key | "Accessibility is key." |
| The first review has no Skip | "the dashboard is about what was worth it to you, so it needs your judgments first" |
| Leaving one out covers that purchase, not the whole store | "the same store can be worth it one time and not the next, so people should judge each purchase" |
| Income, transfers and card payments are left out | "the app is about choices, not every movement of money" |
| Plaid is in the first version | "a Plaid connection is a key part of the experience" |
| Sample data comes with the repo | "anyone who clones this repo needs to run the app without keys" |
| Every bank problem has its own screen | "once Plaid is real, a slow or empty bank can happen, and nobody should get stuck" |
| Answers can't be edited after onboarding, and leaving halfway starts over | It keeps the first version small, and picks saved halfway through could leave someone in a confusing state |
| Phone layout, shown in a phone frame on an iPad or a computer | "people will use this on their phones, but someone reviewing it may open it on a computer" |

## How I used AI

- **Kiro wrote the specs and the app.** I work spec first: requirements, design, tasks, then code. I set the goals, answer Kiro's questions, and approve each spec before it's built.
- **Claude was my wireframing partner.** I made the product and design decisions, and Claude drew the screens and helped me turn my notes into requirements. The wireframes became [`design-reference/`](design-reference/), which Kiro builds from. The app also uses its color and motion files directly.
- **Claude also helped with research, reviews and writing.** It helped with product and market research, checked specs and finished screens against the designs, and helped draft many of my Kiro prompts and this README.
- **The process is logged as it happened.** Kiro hooks save my prompts, what changed, and my decisions with their reasons. If I didn't give a reason, the log says "not stated". The hooks missed a few early prompts, and the log notes where.
- **Nothing leaves my computer without me.** Kiro runs a secret scan before it commits, and nothing is pushed until I say so.

| Spec | Covers |
|---|---|
| [`00-design-system`](.kiro/specs/00-design-system/) | Colors, type, shared parts, motion and accessibility |
| [`foundations`](.kiro/specs/foundations/) | Shared rules for data, sessions and saved ratings |
| [`01-welcome-and-introduction`](.kiro/specs/01-welcome-and-introduction/) | Screens 1.1 to 1.3 |
| [`02-onboarding`](.kiro/specs/02-onboarding/) | Screens 2.1 and 2.2 |
| [`03-connect-with-plaid`](.kiro/specs/03-connect-with-plaid/) | Screens 3.1 to 3.8 |
| [`04-reviews`](.kiro/specs/04-reviews/) | First review (4.1 to 4.6) and later reviews (6.1 to 6.6) |
| [`05-dashboard`](.kiro/specs/05-dashboard/) | Screens 5.1 to 5.5 |

## Known limits

- Only Plaid Sandbox works, and banks that use OAuth aren't supported.
- Bank connections live in the server's memory, so a restart ends them. The app then shows the normal connect screen and keeps your picks. When you connect again or choose sample data, your old ratings are cleared and the first review starts over.
- Ratings stay in one browser. There are no accounts.
- Purchases without a clear category are left out of reviews.
- What people find rewarding is saved and shown on the dashboard, but it isn't used in any numbers yet.
- To change spending types or values, people start over.
- Two things on the dashboard are previews of what's next, so tapping them does nothing yet: the arrow on "All transactions" and the "Update my values" button.
- "Worth It" is a working name.

## What's next

- Test it with real people
- The full list behind "All transactions"
- Changing spending types or values after onboarding
- A details page for "Your values" that shows whether spending matches them
- A Spending page, and tabs to reach it
- Changing a purchase's category from its details page. Plaid picks the category today, so this would fix a wrong one and give a category to purchases that don't have a clear one, which are left out of reviews now
- Making custom categories
- Managing connected banks

## Hosting

Set these in the host's settings page, never in the repo. `.env.example` explains every setting.

- `TRUST_PROXY=1` if one proxy sits in front of the app, so rate limits see each visitor's real address. That proxy must replace any `X-Forwarded-For` value a visitor sends.
- `HOSTED=true` so the session cookie is always sent securely.
- For the test bank, also set the four Plaid settings from "With a Plaid test bank".

## Find your way around

| Folder | What's in it |
|---|---|
| `src/`, `server/`, `shared/` | The screens, the server, and what they share |
| `.kiro/specs/` | A spec for each part of the app |
| `.kiro/steering/` | Rules that guide every Kiro chat |
| `docs/ai-log/` | The log of how it was made |
| `design-reference/` | Screens, colors, type and motion. Start with `START-HERE.md` |
| `data/` | The sample purchases |

`docs/epics.md` and `docs/requirements.md` describe the first version. Where they differ, the specs are right.
