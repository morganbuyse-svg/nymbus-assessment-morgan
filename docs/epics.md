# Epics and requirements

I wrote these with Claude Code while wireframing. They are input for the Kiro specs, not specs themselves.

**Mine** means I decided it. **Suggested** means it came from Claude and I haven't confirmed it.

## 1. Get started

| Requirement | Source |
|---|---|
| Four short intro screens explain the value before setup, and people can skip them | Mine |
| Setup takes at most three active steps and ends with the option to connect a bank through Plaid | Mine |
| People choose up to five things they value, and can change them later | Mine |
| People choose which types of spending are discretionary for them | Mine |
| After connecting, a badge shows how many purchases came in over the last week, before any rating is asked for | Mine |
| People can try the app with sample data, without connecting a bank | Suggested |
| If connecting fails or takes too long, the app says what happened and offers a retry | Suggested |

## 2. Review purchases

| Requirement | Source |
|---|---|
| People swipe left or right to rate each discretionary purchase worth it or not worth it | Mine |
| People can swipe down, or take another action, to leave a purchase out, with an accessible animation | Mine |
| The first review covers the 5 most recent discretionary purchases, then shows a nice job screen and opens the dashboard | Mine |
| The nice job screen has a badge with how many purchases were worth it | Mine |
| Every swipe also has a button and an arrow key, and the last rating can be undone | Suggested |
| Later reviews are also five purchases | Suggested |

## 3. See what was worth it

| Requirement | Source |
|---|---|
| Stats feel rewarding and informative, never punitive | Mine |
| The dashboard leads with the worth-it rate as an interactive gauge, then the total, then a bar for each category | Mine |
| Purchase details stay closed until someone opens them | Mine |
| The rate appears only after five ratings | Suggested |
| Not worth it is never shown in red or described as wasted | Suggested |
| The dashboard shows how worth-it spending lines up with the values people chose | Suggested |

## 4. Understand and organize spending

| Requirement | Source |
|---|---|
| The Spending tab shows a pie chart by category | Mine |
| The All tab lists every purchase imported for the month, tagged with an assumed category | Mine |
| People can change a purchase's category | Mine |
| People can create categories with their own color and icon | Mine |
| Rent, pending purchases and refunds are listed separately, so totals add up | Suggested |
| Stretch goal: people can export their category data as a CSV | Mine |

## 5. Protect personal and financial data

| Requirement | Source |
|---|---|
| Personal information is masked, and collected only where needed | Mine |
| Plaid keys and access tokens stay on the server, out of the browser, logs and repository | Suggested |
| People can delete their data, which also removes the bank connection | Suggested |
