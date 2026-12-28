# Key requirements and edge cases

The short version of what each part of the app must do. It matches the App flow page of the design canvas. `screens.md` has the exact words, sizes and timing, `animations.md` has the animations, and the specs have the testable version.

## Welcome & Introduction

Someone opens the app for the first time. Three short screens share the idea, show how it works, and explain what they’ll get from it.

**Screens**

- 1.1 Welcome: Opening screen
- 1.2 Welcome: How it works
- 1.3 Welcome: Why it helps

**Key requirements**

- Three screens, with one tap each.
- Skip is always there, and goes to choosing spending types.
- One picture keeps moving across all three screens, with a pause button.
- Nothing to type, and no personal details.

**Edge cases**

- Someone pauses: it stays paused on all three screens.
- Someone goes back: the finished picture shows, with no replay.
- Reduced motion is on: nothing moves, and the pause button is hidden.

## Onboarding

People choose the kinds of spending they want to look at, then what feels the most rewarding to them.

**Screens**

- 2.1 Onboarding: Choose spending types
- 2.2 Onboarding: What feels rewarding

**Key requirements**

- 24 spending types to choose from. The usual 12 start picked.
- People pick what feels the most rewarding, with no limit.
- A progress bar shows three steps. Connecting is the third.
- Both answers can be changed later from the dashboard.
- Every type has a name and an icon, so color is never the only clue.

**Edge cases**

- Nothing is picked: stay on the screen, show “Pick at least one to keep going” and read it aloud.
- Someone goes back: their picks are kept.
- Opened from the dashboard: no progress bar, and the button says Done.
- The list is longer than the screen: the button stays in view.

## Connect with Plaid

People link their bank through Plaid, which shares their purchases but never their login. The first three screens are the usual path. The rest show what happens if something goes wrong.

**Screens**

- 3.1 Plaid: Connect your bank
- 3.2 Plaid: Closed before finishing
- 3.3 Plaid: Connection failed
- 3.4 Plaid: Bank is slow
- 3.5 Plaid: No purchases this week
- 3.6 Plaid: Server not answering
- 3.7 Plaid: Bank needs a fresh login
- 3.8 Plaid: Delete my data

**Key requirements**

- People log in to their bank in Plaid’s window. The app never sees the login.
- The connection is read-only.
- Keys and tokens stay on the server, and never reach the browser.
- Card numbers show only the last two digits, and only the details a screen needs are sent to it.
- Sample data works without a bank.
- “Delete everything” ends the bank connection and removes all data.

**Edge cases**

- Plaid is closed early: nothing is imported, and people can try again.
- The connection fails: show a plain message, never the raw error.
- The bank is slow: stay connected, and check again without a new login.
- No purchases this week: try again, connect a different bank or use sample data.
- The bank needs a fresh login: show a card on the dashboard. Ratings are safe.
- Our server doesn’t answer: picks are saved, and Try again repeats the step.

## First Review

The app sorts last week’s purchases into categories. People then go through five of them, one at a time, and decide if each was worth it. It ends with a small celebration.

**Screens**

- 4.1 First review: Categorizing purchases
- 4.2 First review: Ready to start
- 4.3 First review: Rate a purchase
- 4.4 First review: Swiping to worth it
- 4.5 First review: Leaving one out
- 4.6 First review: Ending

**Key requirements**

- Purchases are sorted into categories while a short animation plays.
- Up to five recent purchases, one at a time. One per store, and no more than two from a category.
- Each one is rated Worth it, Not worth it or Leave out.
- People can swipe, tap a button or use the arrow keys.
- Back takes back the last rating.
- The ending plays by itself, then opens the dashboard. Skip is always there.

**Edge cases**

- Fewer than five purchases: use however many there are.
- Nothing to review: say so, and go to the dashboard.
- Pending purchases, refunds and uncategorized ones: never shown for rating.
- Nothing was worth it: the ending counts the purchases reviewed instead.
- Everything was left out: the dashboard shows “No ratings yet”.
- Reduced motion is on: skip the ending and read the result aloud.

## Dashboard

This is the home screen. It shows how much spending felt worth it, and lets people look closer at a category or a purchase, or change a rating.

**Screens**

- 5.1 Dashboard: Main view
- 5.2 Dashboard: Categories view
- 5.3 Dashboard: No ratings yet
- 5.4 Dashboard: Purchase details

**Key requirements**

- The worth-it rate is the money rated worth it, divided by all the money rated.
- It shows from the first rating on.
- Tapping a category on the graph shows its rate and amounts.
- A banner says how many purchases are ready to rate.
- Opening a purchase lets people change its rating. The totals update right away.

**Edge cases**

- No ratings yet: show an empty graph and Start rating, and hide the totals.
- Nothing left to rate: the banner goes away.
- A rating is cleared: the purchase goes back to the ones waiting.
- A purchase is left out: it leaves the list and doesn’t count toward the rate.
- A very small category: its piece stays big enough to see, and the label gives the real amount.
- A long store name: it ends in “…”.

**Out of scope for now**

- All transactions: the card shows how many there are, but it doesn’t open a list yet.
- Your values: no details page yet. People can still update their values.
- A Spending page or bottom tabs.
- Changing a purchase’s category, or making new categories.
- Managing banks, or adding a second one.

## Later reviews

People can come back and rate as many purchases as they like, even from past months. They can stop anytime with Done. A short ending shows how many they reviewed, how many were worth it and the dollars well spent. Then it opens the dashboard.

**Screens**

- 6.1 Later reviews: Rate a purchase
- 6.2 Later reviews: Swiping to worth it
- 6.3 Later reviews: Older months
- 6.4 Later reviews: Ending, purchases reviewed
- 6.5 Later reviews: Ending, how many were worth it
- 6.6 Later reviews: Ending, dollars well spent

**Key requirements**

- Every unrated purchase in the types people picked, newest first, back into past months.
- Rating and Back work the same as in the first review.
- One continuous progress bar, with the month and the count.
- People can tap Done at any time.
- The ending plays by itself in three steps: purchases reviewed, how many were worth it, then the dollars well spent. Then the dashboard opens. Skip is always there.

**Edge cases**

- A month runs out: move to the month before, with no extra screen.
- Done before rating anything: go straight to the dashboard.
- Nothing was worth it: show only the purchases reviewed, then open the dashboard.
- Only one was worth it: say “1 was worth it”.
- Nothing is left to rate: play the same ending, and hide the banner.
- A purchase was left out: it counts as reviewed, but not as worth it, and doesn’t come back.
- Reduced motion is on: skip the ending and read the result aloud.
