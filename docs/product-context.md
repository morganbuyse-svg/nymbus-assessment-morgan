# Product context

**Heads up:** I've already done some brainstorming and wireframing in Claude Code. The results are in `.kiro/steering/design-system.md` and `design-reference/`. Use them for the look and the flow. The specs and the app get made here in Kiro.

Items marked *(suggested)* came from Claude and I haven't confirmed them. Ask me before they become requirements.

## Problem

Someone spends more than they'd like and wants to get serious about their finances. It's hard for an app to assume which purchases are discretionary, and looking back at spending can feel "dreadful or punitive".

## Target segment

A New York City tech employee with no kids and an excessive spending budget. "Specific and targeted segment with high tech adoption and desire for emotion and interactive experiences."

## Opportunities

- Let people decide what's discretionary for them.
- Make reviewing a purchase interactive.
- Show stats that feel rewarding and informative.
- Let people fix the categories an app assumes.

## Vision

"There's so much in the world, but what's important is what's worth it to you. Take hold of your finances by identifying your values."

## Assumptions

Nobody has been interviewed yet, so all of these are untested. Challenge them.

**What I believe**

1. The target is a New York City tech employee with no kids and an excessive spending budget, who wants to get serious about their finances.
2. They adopt new tech easily and want emotional, interactive experiences.
3. An app can't reliably guess what's discretionary, so people should choose for themselves.
4. Stats can feel rewarding and informative.
5. Identifying your values helps you take hold of your finances.

**What the design relies on**

6. People can judge a purchase with one quick swipe, without a longer survey.
7. Five recent purchases are enough to see the point of the app.
8. People will do three setup steps before their first review.
9. People will connect a bank if the app is read-only, masks their details and lets them delete everything.
10. Seeing what was worth it will change how someone spends next time.

## What it does

1. **Intro and setup:** four skippable intro screens. Then people choose up to five values, choose which spending is discretionary, and connect a bank through Plaid or try sample data *(suggested)*.
2. **Review:** swipe right for worth it, left for not worth it, down to leave a purchase out. The first review is the 5 most recent discretionary purchases, then "nice job", then the dashboard.
3. **Dashboard:** a worth-it gauge, the total, and a bar for each category.
4. **Spending and All:** a pie chart by category, and every purchase for the month with a category people can change. They can also create categories.

Mood tracking and a CSV export are stretch goals, not the first version.

## Edge cases

- **Plaid:** closed early, connection fails, slow bank, no purchases, needs a new login later, person deletes their data.
- **Purchases:** wrong or missing category, pending, refunds, and spending that isn't discretionary, such as rent.
- **Review:** fewer than five purchases, none at all, nothing rated worth it, or leaving partway through.
- **Access:** someone can't swipe, or has reduced motion on.

## Privacy and security

- Mask personal information and collect as little as possible.
- Use Plaid Sandbox or made-up data only.
- Plaid keys and tokens stay on the server, out of the browser, logs, chat and this public repository.

## Open questions

- What is the app called, and which icon set does it use?
- Does leaving out cover one purchase, or every one from that store?
- Are custom categories and a longer 1 to 5 survey in the first version?
