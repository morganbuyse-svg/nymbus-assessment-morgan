# What we're building

Working name: **Worth It**. Source: `docs/epics.md`, checked against `docs/product-context.md`, `design-reference/START-HERE.md`, `design-reference/screens.md` and the design system. Nothing is cut or merged.

- **Decided** means the owner decided it: marked Mine in `epics.md`, or a suggestion the owner confirmed (marked *confirmed*).
- **This version** is specs 1 to 3. **Next version** is spec 4. **Later** means not in either. The table at the end of `docs/epics.md` shows which spec covers each requirement.
- Category mapping from Plaid: `docs/plaid-category-rules.md`.

## Build order

This version:
1. **Review and dashboard** (`.kiro/specs/review-and-dashboard/`): the app and server, `/api/purchases` and the masking gate, the first review, nice job, the dashboard and later reviews, on `data/sample-transactions.json`.
2. **Getting started:** intro, setup, the last week badge (screens 01 to 09), and a simple way to start over. Where start over goes is still to be asked.
3. **Plaid connection:** connect the test bank through Plaid Sandbox, bring in purchases, recover when Plaid closes early or fails (screens 20, 21), and remove the connection. It adds the Plaid button on screen 07. "Try sample data" stays, so anyone who clones the repo can run it without keys.

Next version:
4. **Spending and All tabs, changing a category, and the rest of the bank screens** (14 to 16, the tab bar, and 18, 19, 22, 23, 25).

## 1. Get started

### Decided
1. Four short intro screens explain the value before setup, and people can skip them.
2. Setup takes at most three active steps and ends with the option to connect a bank through Plaid.
3. People choose up to five things they value, and can change them later. Changing them reopens the screen 05 tiles from the menu row of the Review tab.
4. People choose which types of spending are discretionary for them.
5. After connecting, a badge shows how many purchases came in over the last week, before any rating is asked for.
6. People can try the app with sample data, without connecting a bank. "Try sample data" loads `data/sample-transactions.json`, a cleaned copy of Plaid Sandbox's `user_yuppie`. *(confirmed)*
7. If connecting fails or takes too long, the app says what happened and offers a retry. This covers screens 20 to 22 and 25, and the fresh login state on screen 23. *(confirmed. Screens 20 and 21 in spec 3, this version. Screens 22, 23 and 25 in spec 4, next version)*

## 2. Review purchases

### Decided
1. People swipe left or right to rate each discretionary purchase worth it or not worth it.
2. People can swipe down, or take another action, to leave a purchase out, with an accessible animation. Leaving out covers that one purchase only.
3. The first review is five purchases from five different discretionary categories: the newest from each, newest first. With fewer than five categories, it fills in with the next most recent purchases. Then it shows a nice job screen and opens the dashboard. It has no Skip. Leaving a purchase out counts as going through it.
4. The nice job screen has a badge with how many purchases were worth it. If none were, or every purchase was left out, the badge says how many were reviewed and the heading stays kind: "Nice job! You're getting clear on what's worth it to you."
5. Every swipe also has a button and an arrow key, and the last rating can be undone, one at a time back to the start of the review. *(confirmed)*
6. Later reviews are also five purchases, the most recent unrated ones, with no category rule. "Continue review" picks up an unfinished one, and Back returns to the dashboard with ratings kept. *(confirmed)*
7. Ratings are kept if someone leaves partway, and the review resumes at the same purchase.
8. The tab bar stays hidden until the Spending and All tabs are built. Reason: "nothing on screen should lead nowhere."

### Later
- Leaving out every purchase from a store.

## 3. See what was worth it

### Decided
1. Stats feel rewarding and informative, never punitive.
2. The dashboard leads with the worth-it rate as an interactive gauge, then the total, then a bar for each category.
3. Purchase details stay closed until someone opens them.
4. The rate appears only after five ratings. Leave-outs don't count toward the five. *(confirmed)*
5. Not worth it is never shown in red or described as wasted. *(confirmed)*

### Later
- The dashboard shows how worth-it spending lines up with the values people chose.

## 4. Understand and organize spending

### Decided
1. The Spending tab shows a ring chart by category. (The epic said pie chart. Screen 14 draws a ring.)
2. The All tab lists every purchase imported for the month, tagged with an assumed category.
3. People can change a purchase's category. When Plaid gives no category or low confidence, the purchase is "Needs a category" and the person is asked once.
4. Pending purchases and refunds are listed separately, so totals add up. Income, transfers and credit card payments are left out of the app and every total. *(confirmed)*

### Later
- People can create categories with their own color and icon. (Marked Mine, moved to later by the owner.)
- Stretch goal: people can export their category data as a CSV.

## 5. Protect personal and financial data

### Decided
1. Personal information is masked, and collected only where needed. Accounts show the last two digits (••42).
2. Plaid keys and access tokens stay on the server, out of the browser, logs and repository. *(confirmed)*
3. People can delete their data, which also removes the bank connection. *(confirmed. Removing the connection is in spec 3 and starting over in spec 2, this version. Screens 18 and 19 are in spec 4, next version)*

## Scope and layout

- Phone first, and it works at any phone width. On a computer, the phone layout is centered on the page. No separate tablet or desktop design.
- No app accounts or logins in the first version.
- Not in the first version and not added to the epics: mood tracking, the 1 to 5 survey.
- Placeholder icons from the design until an icon set is chosen.

## Sample data and tests

- Store names are cleaned to read well on a card, with street and city names removed, and the account is kept as its last two digits only (`NAME_FIXES` in the script). "BROADWAY 5th AVE TC" became "Broadway" and "Of Modern Art" became "Museum of Modern Art", the owner's choices.
- `data/sample-transactions.json` comes from `scripts/plaid-sandbox-explore.mjs` (`node --env-file=.env scripts/plaid-sandbox-explore.mjs`). It has no ids, tokens or locations.
- Dates are frozen, with a `today` value in the file, as in `design-reference/sample-data.json`.
- One account. Shown as its last two digits.
- Recurring charges stay in whatever category Plaid gives them. Unsure ones are asked once.
- Kiro's assumptions, kept: beer, wine and liquor stores go to Going out, and "unknown" confidence counts as low.
- Rules the Plaid sample can't test, such as refunds, credit card and loan payments, are tested with `design-reference/sample-data.json` and small made-up examples in the tests.

## Owner's reasons

- **Custom categories move to a later version.** Reason: "I think the MVP needs to be constrained to the key parts of the experience; onboarding, a plaid connection, accurate categories, interactive classification, and a list of transactions retrieved."
- **Dashboard and Spending tab (pie chart) stay in the first version.** Reason: "it's an important part of the foundation app experience."
- **Button, arrow key and undo for every swipe are a requirement.** Reason: "Accessibility is key."
- **The rate appears only after five ratings.** Accepted the recommended option. Reason: not stated.
- **Owner's note on access (now covered by removing Skip):** "the dashboard can't get accessed by a user till they choose sample data to go through the classification, or connect their plaid to go through the classification. For demo purposes, we'll use the fake plaid bank."
- **Sample data comes from Plaid Sandbox, not a separate feature (owner's own answer).** Reason: "Plaid sandbox provides sample data; there's a profile called user_yuppie that we'll use. Additionally, we'll use their "Test Platypus Bank" for the connection and other errors."
- **"Try sample data" loads a cleaned sample file stored in the repo (owner's answer, picked Other).** Reason: "anyone who clones this repo needs to run the app without keys." Plaid later gives the same shape. If the Sandbox pull fails after a couple of tries, use `design-reference/sample-data.json`.
- **Plaid categories are mapped to the app's categories with three new ones (Health, Travel, Everything else); income, transfers and credit card payments stay out of every total.** Reason: "the app is about choices, not every movement of money." Full rules in `docs/plaid-category-rules.md`.
- **Low-confidence or missing Plaid categories stay as Needs a category, and the person is asked.** Accepted the recommended option. Reason: "better to check once than wrongly assume, particularly if it's a recurring charge." Changing a purchase's category by hand stays a Decided requirement (epic 4, #3).
- **Remove Skip from the first review (screen 10).** Accepted the recommended option. Reason (given afterwards): "the dashboard is about what was worth it to you, so it needs your judgments first." The owner's rule: "The dashboard opens once someone has gone through their first purchases, up to five. Leaving a purchase out counts as going through it."
- **Leave-outs don't count toward the five ratings.** Accepted the recommended option. Reason: "The gauge should only show a rate based on purchases someone actually judged." The dashboard still opens after the first review, and shows the "before five ratings" state until five purchases are rated.
- **Leaving out covers just that purchase.** Accepted the recommended option. Reason: "the same store can be worth it one time and not the next, so people should judge each purchase." Leaving out a whole store goes on the list for later.
- Effect of the custom categories decision: screen 17 and the "Make a new category" buttons on screens 14 and 16 are out of the first version.
- **Answered the open list together: "Yes to all your recommendations", with these changes.** Reasons not stated, except where quoted.
  - Retry after a failed connection, and delete data: requirements, built "after the first review and dashboard work with sample data." Reason: "the review and dashboard are the heart of the idea, so I want them working before I connect Plaid."
  - Layout: "design for phones, and make it work at any phone width. On a computer, show the phone layout centered on the page." Reason: "people will use this on their phones, but someone reviewing it may open it on a computer."
  - Working name "Worth It", placeholder icons kept.
  - Recurring charges in different categories: left as they are, "but still ask the person once when we're unsure of a category."
  - Rules missing from the sample data, such as credit card and loan payments: "use small made-up examples in the tests." Reason: "made-up rows in the Plaid sample would make it look like Plaid sent them."
- **Plaid is in this version: people can connect a test bank through Plaid Sandbox (spec 3).** Reason: "a Plaid connection is a key part of the experience, like I said when we set the MVP." "Try sample data" stays, "so anyone who clones the repo can run it without keys."
- **Spending and All tabs, changing a category, and the rest of the bank screens move to the next version.** Reason: "I want the main experience working well before I add more."
- **A simple way to start over goes in spec 2.** Where it goes is to be asked then. Reason: not stated.
- **Purchases without a category are skipped by the review in this version, and this is listed in the README as a known limit.** Reason: not stated.

## Open

- The final app name and icon set. "Worth It" is the working name.
