# Epics and requirements

I wrote these with Claude Code while wireframing. They are input for the Kiro specs, not specs themselves. They are updated to match decisions made since. `docs/requirements.md` and `.kiro/specs/` hold the detail.

**Mine** means I decided it. **Confirmed** means it came from Claude and I confirmed it. **Later** means not in this version or the next one.

## Specs

| # | Spec | When |
|---|---|---|
| 1 | Review and dashboard (`.kiro/specs/review-and-dashboard/`). Also sets up the app, the server, `/api/purchases` and the masking gate | This version, built first |
| 2 | Getting started: intro, setup, the last week badge, and a simple way to start over | This version, built second |
| 3 | Plaid connection: connect the test bank through Plaid Sandbox, bring in purchases, recover when Plaid closes early (screen 20) or fails (screen 21), and remove the connection. "Try sample data" stays | This version, built third |
| 4 | Spending and All tabs, changing a category, and the rest of the bank screens: bank slow (22), needs login (23), no purchases (25), manage bank (18) and delete data (19) | Next version |

## 1. Get started

| Requirement | Source |
|---|---|
| Four short intro screens explain the value before setup, and people can skip them | Mine |
| Setup takes at most three active steps and ends with the option to connect a bank through Plaid | Mine |
| People choose up to five things they value, and can change them later | Mine |
| People choose which types of spending are discretionary for them | Mine |
| After connecting, a badge shows how many purchases came in over the last week, before any rating is asked for | Mine |
| People can try the app with sample data, without connecting a bank. The sample is a cleaned copy of Plaid Sandbox data, with store names that read well, no street or city names, and account numbers cut to their last two digits | Confirmed |
| If connecting fails or takes too long, the app says what happened and offers a retry | Confirmed |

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
| People can delete their data, which also removes the bank connection | Confirmed |

## Which spec covers each requirement

This covers every requirement above that isn't marked Later. Where two specs share one, the first spec listed does the main part.

| Epic | Requirement | Spec | When |
|---|---|---|---|
| 1 | Four skippable intro screens | 2 | This version |
| 1 | Setup in at most three steps, ending with the option to connect through Plaid | 2. The Plaid button on screen 07 arrives with 3 | This version |
| 1 | Choose up to five values, and change them later | 2, which also adds the way back in from the dashboard (built in spec 1) | This version |
| 1 | Choose which spending is discretionary | 2, which replaces spec 1's fixed list | This version |
| 1 | Badge with last week's purchases, before any rating | 2, after "Try sample data". 3, after connecting the test bank | This version |
| 1 | Try the app with sample data | 1 (the data, the server and `/api/purchases`) and 2 (the "Try sample data" choice) | This version |
| 1 | Retry when Plaid closes early or connecting fails (screens 20, 21) | 3 | This version |
| 1 | Retry when the bank is slow, or has no purchases (screens 22, 25) | 4 | Next version |
| 2 | Swipe right or left to rate | 1 | This version |
| 2 | Leave a purchase out, with an accessible animation | 1 | This version |
| 2 | First review of five from five categories, then nice job and the dashboard | 1 | This version |
| 2 | Nice job badge | 1 | This version |
| 2 | A button and an arrow key for every swipe, and undo | 1 | This version |
| 2 | Later reviews of five | 1 | This version |
| 2 | Ratings kept when leaving partway | 1 | This version |
| 2 | Tab bar hidden until Spending and All are built | 1, 2 and 3 keep it hidden. 4 shows it | This version |
| 3 | Stats feel rewarding, never punitive | 1 | This version |
| 3 | Gauge, then total, then category bars | 1 | This version |
| 3 | Purchase details stay closed until opened | 1 | This version |
| 3 | Rate appears only after five ratings | 1 | This version |
| 3 | Not worth it never red or "wasted" | 1 | This version |
| 4 | Spending tab ring chart | 4 | Next version |
| 4 | All tab with every purchase for the month | 4 | Next version |
| 4 | Change a purchase's category, and "Needs a category" asked once | 4 | Next version |
| 4 | Pending purchases and refunds listed separately. Income, transfers and card payments left out | 4 lists them. 1 keeps them out of the review and dashboard, 1 and 3 leave income and transfers out of the data | Next version, partly this version |
| 5 | Personal information masked, and accounts shown as the last two digits | 1 (masking gate). 3 sends Plaid data through the same gate | This version |
| 5 | Plaid keys and tokens stay on the server | 3 | This version |
| 5 | Delete data and the bank connection | 3 removes the connection. 2 adds a simple way to start over. 4 adds manage bank (18) and delete data (19) | This version, partly next |

**Known limit in this version:** purchases with no category, or a low-confidence one, are skipped by the review, and nobody is asked about them. "Needs a category" arrives with spec 4.
