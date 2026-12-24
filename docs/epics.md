# Epics and requirements

I wrote these with Claude Code while wireframing. They are input for the Kiro specs, not specs themselves. They are updated to match decisions made since. `docs/requirements.md` and `.kiro/specs/` hold the detail.

**Mine** means I decided it. **Confirmed** means it came from Claude and I confirmed it. **Later** means not in the first version.

## 1. Get started

| Requirement | Source |
|---|---|
| Four short intro screens explain the value before setup, and people can skip them | Mine |
| Setup takes at most three active steps and ends with the option to connect a bank through Plaid | Mine |
| People choose up to five things they value, and can change them later | Mine |
| People choose which types of spending are discretionary for them | Mine |
| After connecting, a badge shows how many purchases came in over the last week, before any rating is asked for | Mine |
| People can try the app with sample data, without connecting a bank. The sample is a cleaned copy of Plaid Sandbox data, with store names that read well, no street or city names, and account numbers cut to their last two digits | Confirmed |
| If connecting fails or takes too long, the app says what happened and offers a retry (built after the review and dashboard) | Confirmed |

## 2. Review purchases

| Requirement | Source |
|---|---|
| People swipe left or right to rate each discretionary purchase worth it or not worth it | Mine |
| People can swipe down, or take another action, to leave a purchase out, with an accessible animation. Leaving out covers that one purchase only | Mine |
| The first review is five purchases from five different discretionary categories, the newest from each, newest first. With fewer than five categories, it fills in with the next most recent purchases. Then it shows a nice job screen and opens the dashboard. It has no Skip, and leaving a purchase out counts as going through it | Mine |
| The nice job screen has a badge with how many purchases were worth it. If none were, or every purchase was left out, the badge says how many were reviewed and the heading stays kind | Mine |
| Every swipe also has a button and an arrow key, and the last rating can be undone, step by step back to the start of the review | Confirmed |
| Later reviews are also five purchases, the most recent unrated ones, with no category rule. "Continue review" picks up an unfinished one, and Back returns to the dashboard with ratings kept | Confirmed |
| Ratings are kept if someone leaves partway, and the review resumes at the same purchase | Mine |
| The tab bar stays hidden until the Spending and All tabs are built | Mine |

## 3. See what was worth it

| Requirement | Source |
|---|---|
| Stats feel rewarding and informative, never punitive | Mine |
| The dashboard leads with the worth-it rate as an interactive gauge, then the total, then a bar for each category | Mine |
| Purchase details stay closed until someone opens them | Mine |
| The rate appears only after five ratings. Leave-outs don't count toward the five | Confirmed |
| Not worth it is never shown in red or described as wasted | Confirmed |
| The dashboard shows how worth-it spending lines up with the values people chose | Later |

## 4. Understand and organize spending

| Requirement | Source |
|---|---|
| The Spending tab shows a ring chart by category (the epic said pie chart, screen 14 draws a ring) | Mine |
| The All tab lists every purchase imported for the month, tagged with an assumed category | Mine |
| People can change a purchase's category | Mine |
| People can create categories with their own color and icon | Later |
| Pending purchases and refunds are listed separately, so totals add up. Income, transfers and credit card payments are left out of the app and every total | Confirmed |
| Stretch goal: people can export their category data as a CSV | Later |

## 5. Protect personal and financial data

| Requirement | Source |
|---|---|
| Personal information is masked, and collected only where needed. Accounts show only their last two digits | Mine |
| Plaid keys and access tokens stay on the server, out of the browser, logs and repository | Confirmed |
| People can delete their data, which also removes the bank connection (built after the review and dashboard) | Confirmed |
