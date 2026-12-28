# Screens

One section for each screen, grouped by journey. Words in quotes are the exact words on screen. Stores, amounts and dates are sample data.

## How to name a screen

Every screen has a label, such as "5.4 Dashboard: Purchase details". The first number is the journey, and the second is the screen's place in it. The picture and the HTML file start with the same number, so this one is `screens/5.4-dashboard-purchase-details.png`.

**1. Welcome and introduction**

| Screen | File in `screens/` | Old number |
|---|---|---|
| 1.1 Welcome: Opening screen | `1.1-welcome-opening-screen` | 01 |
| 1.2 Welcome: How it works | `1.2-welcome-how-it-works` | 02 |
| 1.3 Welcome: Why it helps | `1.3-welcome-why-it-helps` | 04 |

**2. Onboarding**

| Screen | File in `screens/` | Old number |
|---|---|---|
| 2.1 Onboarding: Choose spending types | `2.1-onboarding-choose-spending-types` | 05 |
| 2.2 Onboarding: What feels rewarding | `2.2-onboarding-what-feels-rewarding` | 06 |

**3. Connect with Plaid**

| Screen | File in `screens/` | Old number |
|---|---|---|
| 3.1 Plaid: Connect your bank | `3.1-plaid-connect-your-bank` | 07 |
| 3.2 Plaid: Closed before finishing | `3.2-plaid-closed-before-finishing` | 20 |
| 3.3 Plaid: Connection failed | `3.3-plaid-connection-failed` | 21 |
| 3.4 Plaid: Bank is slow | `3.4-plaid-bank-is-slow` | 22 |
| 3.5 Plaid: No purchases this week | `3.5-plaid-no-purchases-this-week` | 25 |
| 3.6 Plaid: Server not answering | No picture yet. It uses the picture from 3.3 | 26 |
| 3.7 Plaid: Bank needs a fresh login | `3.7-plaid-bank-needs-fresh-login` | 34 |
| 3.8 Plaid: Delete my data | `3.8-plaid-delete-my-data` | 19 |

**4. First review**

| Screen | File in `screens/` | Old number |
|---|---|---|
| 4.1 First review: Categorizing purchases | `4.1-first-review-categorizing-purchases` | 08 |
| 4.2 First review: Ready to start | `4.2-first-review-ready-to-start` | 09 |
| 4.3 First review: Rate a purchase | `4.3-first-review-rate-a-purchase` | 10 |
| 4.4 First review: Swiping to worth it | `4.4-first-review-swiping-to-worth-it` | 39 |
| 4.5 First review: Leaving one out | `4.5-first-review-leaving-one-out` | 24 |
| 4.6 First review: Ending | `4.6-first-review-ending` | 11 |

**5. Dashboard**

| Screen | File in `screens/` | Old number |
|---|---|---|
| 5.1 Dashboard: Main view | `5.1-dashboard-main-view` | 12 |
| 5.2 Dashboard: Categories view | `5.2-dashboard-categories-view` | 40 |
| 5.3 Dashboard: No ratings yet | `5.3-dashboard-no-ratings-yet` | 29 |
| 5.4 Dashboard: Purchase details | `5.4-dashboard-purchase-details` | 31 |
| 5.5 Dashboard: Settings sheet | No picture | None |

**6. Later reviews**

| Screen | File in `screens/` | Old number |
|---|---|---|
| 6.1 Later reviews: Rate a purchase | `6.1-later-reviews-rate-a-purchase` | 35 |
| 6.2 Later reviews: Swiping to worth it | `6.2-later-reviews-swiping-to-worth-it` | 36 |
| 6.3 Later reviews: Older months | `6.3-later-reviews-older-months` | 37 |
| 6.4 Later reviews: Ending, purchases reviewed | `6.4-later-reviews-ending-purchases-reviewed` | 38 |
| 6.5 Later reviews: Ending, how many were worth it | `6.5-later-reviews-ending-how-many-worth-it` | 42 |
| 6.6 Later reviews: Ending, dollars well spent | `6.6-later-reviews-ending-dollars-well-spent` | 41 |

## Before you start

Each journey has its own spec. The key requirements and edge cases for each part are in `requirements-and-edge-cases.md`. Every animation, with its length and curve, is in `animations.md`.

The usual path is 1.1, 1.2, 1.3, 2.1, 2.2, 3.1, Plaid's window, 4.1, 4.2, 4.3, 4.6, 5.1.

**The first version is small on purpose.** After setup and the first review, the app is the dashboard, plus a details page for each rated purchase. There is no Spending page and there are no bottom tabs.

**Colors, December 27:** every page is white. The big moments (1.1, 1.2, 1.3, 4.1, 4.2, 4.6, 6.4, 6.5 and 6.6) use `light-purple`, with white badges and `ink` text. There are no full violet screens and no lime badges.

**Old numbers:** until the evening of December 27, screens had two-digit numbers, such as 31. If a spec, a comment or a file still uses one, find it under "Old number" in the tables above.

**Retired:** files that start with `retired-` are old screens. Ignore them, and don't build them.

---

## 1. Welcome and introduction

These rules cover 1.1, 1.2 and 1.3.

- Each screen only needs a tap. "Skip" goes to 2.1.
- The picture is `picture-xl`. A pause button sits beside Skip, and the choice carries across all three.
- **One continuous scene.** The ring of purchase cards on 1.1 keeps turning through 1.2 and 1.3, and never restarts.
- Going back shows the finished picture, with no replay.
- With reduced motion on, the finished picture shows, nothing turns and the pause button is hidden.

### 1.1 Welcome: Opening screen

- **For:** saying what the app believes.
- **Words:** "There's so much in the world. What matters is what's worth it to you."
- **Button:** "Get started" goes to 1.2.
- **Picture:** `light-purple`. Purchase cards spiral out from the center once over `time-welcome`, then keep turning.

### 1.2 Welcome: How it works

- **For:** what people do in the app. 1.1 is the idea, 1.2 is how it works, and 1.3 is what people get from it.
- **Words:** "Sort last week's purchases by what was worth it to you."
- **Button:** "Show me how" goes to 1.3. Back goes to 1.1.
- **Picture, in order:**
  1. The `light-purple` of 1.1 stays. The ring speeds up a little (`ring-speed-up-intro`), and fades to 42% so it sits behind.
  2. One large blue card lands in the middle (`card-land`), then turns slowly the other way. It always opens upright at its normal tilt, however long the person stayed on 1.1.
  3. A lime check pops onto its corner (`shape-pop-in`).

### 1.3 Welcome: Why it helps

- **For:** the payoff, and the launch into setup.
- **Words:** "Knowing what you value can change how you spend and live."
- **Button:** "Let's go" goes to 2.1. Back goes to 1.2.
- **Picture, in order:**
  1. The `light-purple` stays while the ring keeps turning (`ring-speed-up-transform`). The cards are solid while they gather, and the blue card with its check shrinks into the deck with them instead of vanishing.
  2. The ring cards fly into the center, one after another (`time-gather`), and the blue card joins them.
  3. A white badge with a solid `ink` heart lands there.
  4. Eight cards fan out behind the badge. They are all 78 x 120px and exactly 45 degrees apart, so the shape is symmetrical. This bloom turns slowly, once every 48 seconds.
  5. A light runs once around the badge.
- **On tap:** the badge winds back, then grows until it fills the screen in solid white (`time-launch`). 2.1 opens from the center in a circle and its tiles rise in turn. Skip and reduced motion go straight to 2.1.

---

## 2. Onboarding

Setup is three steps: 2.1, 2.2, then 3.1, which is the first Plaid screen.

- **Progress bar:** it sits in the menu row, between Back and the words "1 of 3". Three bars, each 8px tall with a 6px gap. Finished and current steps are `ink`, the rest are `track`. It's spoken as "Step 1 of 3".
- The progress bar replaces the old "Step 1 of 3" tag.

### 2.1 Onboarding: Choose spending types

- **For:** letting people say which spending is discretionary.
- **Words:** "Which of these feel like a choice?" Then "This is your discretionary spending: things you buy by choice. We picked the usual ones, so add or remove any you like."
- **Choices:** Dining out, Fast food, Coffee, Going out, Shopping, Clothes, Electronics, Books, Games, Rides, Subscriptions, Gifts and giving, Home goods, Personal care, Fitness, Pets, Health, Travel, Groceries, Housing, Utilities, Gas and parking, Transit, Everything else. That is 24, in this order. "No category" never shows here.
- **Already picked the first time:** the first 12, from Dining out to Gifts and giving. People can add or remove any of them.
- **Button:** "Next" goes to 2.2. Back goes to 1.3. With nothing picked, the button still works: it stays on this screen and shows "Pick at least one to keep going" above the button, spoken as an alert. When this screen opens from the dashboard, there is no progress bar, the button says "Done", and both go back to the dashboard.
- **States:**
  - Each tile has the category's shape and icon, then its name. When picked, a 24px `ink` check with a 2px white ring sits on the top right corner and hangs over the edge by about 8px. The list must not clip it. There is no limit on picks, so nothing fades. Picks are kept when people go back.
  - A picked tile turns white, with a 2.5px `ink` outline and a check. It grows 3% and sets `aria-pressed`.
- **Sizes:** 66px tall, two columns, 14px label. The list scrolls, and its last 28px fade out to show there is more. The button stays in view.
- **Color:** only the shape carries the category color, and every category has its own. None of them is gray. Nothing in the tile is cut off, including shadows.
- **New types, and what Plaid calls them:**

| Type | Plaid categories | Used to be in |
|---|---|---|
| Fast food | Fast food, Vending machines | Dining out |
| Clothes | Clothing and accessories | Shopping |
| Electronics | Electronics | Shopping |
| Books | Bookstores and newsstands | Shopping |
| Games | Video games | Going out |
| Fitness | Gyms and fitness centers, Sporting goods | Health, Shopping |
| Gas and parking | Gas, Parking, Tolls | Transit |
| Personal care | The rest of Personal care | Health |
| Home goods | Home improvement (all) | Shopping |
| Pets | Pet supplies, Veterinary services | Shopping, Health |
| Gifts and giving | Gifts and novelties, Donations | Shopping, Everything else |

Plaid has 104 detailed categories. The rest keep the type they have today, and Insurance, Childcare, Education, fees and loans stay in Everything else.

### 2.2 Onboarding: What feels rewarding

- **For:** what matters to people, asked right after they choose their spending.
- **Words:** "What feels the most rewarding?" Then "Pick anything you’re glad to spend on."
- **Choices:** Home, Good food, Getting around, Health, Entertainment, Technology, Travel, Style, Learning, Friends and family, Giving, Savings. The picture shows three picked.
- **Button:** "Next" goes to 3.1. Back goes to 2.1. With nothing picked, it works the same way as 2.1.
- **States:** the same tiles, picked look and sizes as 2.1. There is no maximum, so nothing fades. A line above the button says "3 picked" and is spoken. With nothing picked, it says "Pick as many as you like".
- **Picks:** saved with the setup answers, and kept when people go back.
- **What the answers do:** save them with the setup answers. They are meant to count toward what is worth it, and how is still open. Don't calculate or show anything from them yet.

---

## 3. Connect with Plaid

3.1 is the last step of setup, so it has the same progress bar as 2.1 and 2.2. 3.2, 3.3, 3.4, 3.5 and 3.6 show when something goes wrong.

**When something goes wrong**

These rules cover 3.2, 3.3, 3.4, 3.5 and 3.6. 3.7 is different: it sits on the dashboard.

- The picture is `picture-standard` on `light-purple`, with nothing behind it and no confetti, because these aren't celebrations. The short lines around a break are plain `ink`. 3.2 is a plug pulled from its socket, 3.3 is a torn card, 3.4 is a snail with a wavy shell and a slightly jagged spiral, and 3.5 is a calendar with one shape filled in. Each is one drawing in its HTML file, hidden from screen readers. 3.6 isn't drawn here, so match it to these.
- The words say what happened, and the primary button always says "Try again".
- Buttons stay at the bottom, whatever the length of the text.
- "Try sample data" is offered on every screen except 3.6.

### 3.1 Plaid: Connect your bank

- **For:** bringing in purchases safely.
- **Words:** "Connect with Plaid". Then "See what you bought and decide what was worth it. Plaid links your bank securely, and we never see your login."
- **Three points on the picture:** "Read-only", "Masked accounts", "Disconnect anytime". They are real text, read as a list. "Disconnect anytime" is true because of 3.8, which ends the bank connection, so 3.8 has to work before this text ships.
- **Buttons:** "Choose my bank" opens Plaid's window. If that works, go to 4.1. If not, go to 3.2 or 3.3. "Try sample data" (tertiary) loads the sample purchases and goes to 4.1. After a server restart or an idle expiry has ended the bank connection, this is the same normal screen with no notice, and the person's picks are kept. Connecting again or choosing sample data then clears the old ratings, so the first review starts over at 4.1, 4.2 and the five cards.
- **Picture:** mostly white. Four purchase cards stream out of a blue bank once, growing as they go.

### 3.2 Plaid: Closed before finishing

- **When:** the person closes Plaid's window before finishing.
- **Words:** "No bank connected yet". Then "Plaid closed before you finished, so nothing was imported. Pick up again whenever you're ready."
- **"Try again"** opens Plaid's window.

### 3.3 Plaid: Connection failed

- **When:** Plaid or the bank reports an error.
- **Words:** "That didn't connect". Then "Something went wrong between Plaid and your bank. Nothing was imported, so it's safe to try again."
- **"Try again"** opens Plaid's window. Never show the raw error.

### 3.4 Plaid: Bank is slow

- **When:** the bank is connected, but its purchases haven't arrived.
- **Words:** "Your bank is taking its time". Then "You're connected. Some banks need a few minutes to send purchases, and there's no need to log in again."
- **"Try again"** checks for purchases, without a new login.

### 3.5 Plaid: No purchases this week

- **When:** the bank connected, but there is nothing from this week.
- **Words:** "Nothing from this week yet". Then "Your bank connected fine. New purchases will show up here as you spend."
- **Buttons:** "Try again" checks again. "Connect a different bank" (secondary) opens Plaid's window. "Try sample data" is tertiary.

### 3.6 Plaid: Server not answering

- **When:** our own server doesn't answer within 15 seconds, fails, or answers in a shape the app can't read, during setup or import.
- **Words:** "We couldn't reach the app". Then "Nothing was imported, and your picks are saved on this device. Check your connection, then try again."
- **Picture:** none of its own yet. It reuses the picture from screen 3.3.
- **Buttons:** only "Try again", which repeats the action that failed. There is no "Try sample data", because sample data also comes from the server.

### 3.7 Plaid: Bank needs a fresh login

- **When:** the bank asks people to log in again, so new purchases stop coming in.
- **Where:** an amber card (`category-rides`, `radius-24`) at the top of 5.1, above the switch. The rest of the dashboard works as usual.
- **Words:** "Your bank needs a fresh login". Then "New purchases are paused. Your ratings are safe."
- **Button:** "Log in with Plaid" (secondary) opens Plaid's window for the same connection. When that works, the card goes away.

### 3.8 Plaid: Delete my data

- **For:** making sure before something that can't be undone.
- **Words:** "Delete everything?" Then "This ends the bank connection and removes your purchases, categories and ratings. It can't be undone."
- **Buttons:** "Yes, delete my data" deletes it and returns to the start. "Keep my data" and close go back to 5.1.

---

## 4. First review

### 4.1 First review: Categorizing purchases

- **For:** making the wait clear and calm.
- **Words:** "Categorizing your spending", centered. Nothing else is written on the screen.
- **Progress:** no bars and no text. The animation shows the wait. A hidden `progressbar` still speaks each step to screen readers: "Connecting your bank", "Getting your purchases", then "Sorting them into types".
- **Buttons:** pause only. As soon as the purchases are ready, show 4.2 in place, with no change of screen. Show 4.1 for at least 2.5 seconds, so it never flashes. If the bank is slow, go to 3.4. If nothing came in, go to 3.5.
- **Picture:** `picture-full` in `light-purple`, with the same white badge as 1.3 and 4.6. The words sit on top of it in `ink`, near the bottom.
  1. The badge spins in (`badge-spin-in`) with an open `ink` lock on it. The keyhole is white, with no lime. It is the same size and in the same place as the count badge on 4.2 (224px, scaled 1.22).
  2. White purchase cards drop into the lock, one every 0.9 seconds (`sort-card-in`). The lock swells a little as each one lands (`sort-lock-swell`).
  3. Category shapes pop out from behind the badge, one every 0.4 seconds (`sort-shape-out`), then circle it slowly and stay upright, once every 44 seconds (`sort-orbit`).
  4. Cards keep dropping until the purchases are ready.
- **Reduced motion:** the badge, the lock and all six shapes, still. No cards.

### 4.2 First review: Ready to start

- **Frames in order:** `motion/4.1-to-4.2-first-review-lock-closes.png`
- **For:** giving people one fact, then getting them to their own purchases. This is the end of 4.1, not a separate screen.
- **What happens, in order:** the cards stop. The lock clicks shut and shrinks away (`sort-lock-done`). The badge stays the same size. The number lands on it (`count-land`, after 0.85 seconds) with three small sparkles. Then the words and button rise.
- **Words on the badge:** "6 purchases last week", in `ink` on white. This is the screen's heading. Don't say that people chose them, because they haven't said so yet. **Below, centered:** "Ready for your first review?" Then "See five purchases, one at a time, and decide if you'd buy them again.", which explains the "1 of 5" on 4.3. The number is live. For one purchase: "See one purchase, and decide if you'd buy it again." With nothing to review: "Nothing to review yet", then "New purchases will show up on your dashboard."
- **Number:** every purchase from the last 7 days, except refunds.
- **Button:** "Start my review" goes to 4.3. If there is nothing to review, it says "See my dashboard" and goes to 5.1.
- **Reduced motion:** the finished picture shows straight away.

### 4.3 First review: Rate a purchase

- **For:** judging one purchase at a time.
- **Menu row:** Back, five progress steps, then "1 of 5", like setup. Finished steps are full, and the current one is half full. There is no tag.
- **Back** takes back the last rating and shows that purchase again. On the first card it goes to 4.2. There is no Undo button.
- **Words:** "Would you buy it again?" Then "Swipe the card, or use the buttons".
- **What's in it:** the five most recent discretionary purchases, newest first, kept varied: one per store, at most two from one category, and subscriptions only when nothing else is left. If that gives fewer than five, relax the rules in reverse order. No pending purchases, refunds or uncategorized ones. With fewer than five purchases, use however many there are. Later reviews follow the same rules.
- **Teaching the swipe:** there's no practice screen. On the first card of the first review, the real card sways right with the "Worth it" label showing, then left with "Not worth it" (`practice-card-sway`, once, 4.2 seconds, after half a second). The matching button grows 5%. It stops as soon as the person touches the card, a button or a key, and it never plays again. With reduced motion, the card stays still.
- **Rating buttons:** two tiles side by side, 92px tall, `radius-24`. "Not worth it" is `sheen-not-worth-it-soft` with a cross, and "Worth it" is `sheen-worth-it` with a check. Each has a category-style shape in its top right corner that runs off the edge. As the card is dragged toward a tile, the tile grows up to 6%, and its shape turns up to 24 degrees and grows up to 14%.
- **"Leave out":** a small pill centered below the tiles, 44px tall.
- **Rating:**

| Rating | Swipe | Key | Button |
|---|---|---|---|
| Worth it | Right | Right arrow | "Worth it" |
| Not worth it | Left | Left arrow | "Not worth it" |
| Leave out | Down | Down arrow | "Leave out" |

- **Category tag:** a label, not a button. There is no Skip.
- **After the last card:** go to 4.6.
- **Motion:** a rated card leaves toward its choice (`time-rate-exit`, 0.55s, `ease-rate-exit`). It stays solid for the first half and then fades, and its label shows until it is gone. Leave out is screen 4.5.
- **Spacing:** 16px between the words and the card, and 40px under "Leave out". The card fills the space that is left. The next card peeks out under it by about 8px.
- **Swiping right:** see 4.4.
- **Later reviews** are 6.1 to 6.6.

### 4.4 First review: Swiping to worth it

- 4.3 while a card is dragged to the right, toward "Worth it". Dragging left works the same way, toward "Not worth it".

### 4.5 First review: Leaving one out

- **Frames in order:** `motion/4.5-first-review-leaving-one-out.png`
- **For:** making "this one doesn't count" quick and satisfying. This is screen 4.3 while a card is dragged down.
- **What happens:**
  1. Over the first 70px of the drag, the card turns grey and cuts open near its bottom edge. A "Leave out" label shows on the card.
  2. On release past 90px, or from the button or down arrow, the card slides down through the cuts (`time-shred`).
  3. 14 paper clippings pop up from the bottom and fall (`time-clippings`). They never block the next card.
- **How it's built:** the card stays in one piece and slides down inside a clipped window. The cuts are nine tapered wedges in the page color, drawn once on top and never moving. A grey copy of the card fades in over it. Only transform and opacity animate: no mask, no filter, no blur.
- **Reduced motion:** the next card replaces it straight away.

### 4.6 First review: Ending

- **Frames in order:** `motion/4.6-to-5.1-first-review-ending.png`
- **For:** a reward. It plays by itself after the first review. Later reviews end with 6.4, 6.5 and 6.6.
- **Words:** "Nice job!" above a badge that says "3 of 5 were worth it" ("1 of 5 was worth it" for one). There is no other text and no main button.
- **Button:** only "Skip", top right, which goes to 5.1 straight away.
- **Timing:** it eases in. When the last card has left, `light-purple` opens as a circle from the middle in 0.7 seconds (`finish-open`), the badge spins in, and the confetti bursts at 0.55 seconds. Then after `time-finish` it closes in a circle into the middle of the ring on 5.1 (`finish-close`). That is about 34% down the screen.
- **State:** if nothing was worth it, the badge counts purchases reviewed instead, such as "5 purchases reviewed".
- **Changing your mind:** any rating can be changed later, from 5.4.
- **Reduced motion:** skip this screen. Go to 5.1, and say "Nice job. 5 purchases reviewed. This is your dashboard."
- **Picture:** `picture-full` in `light-purple`, with a white badge. The shapes of the worth-it categories sit around it, and confetti bursts once.

---

## 5. Dashboard

These rules cover 5.1, 5.2 and 5.3. Screen 5.4 opens from 5.1. The rate shows from the first rating on.

### 5.1 Dashboard: Main view

- **For:** showing what was worth it, then inviting the next rating.
- **Background:** white, and the page scrolls. The pictures of 5.1, 5.2 and 5.3 show the whole page. Nothing on it has a full-width color block except the values section.
- **Six parts, top to bottom:**
  1. **Switch:** "Worth it or not" and "Categories", in a white pill with `raise-panel`. The chosen side is `ink` with white text. It's a radio group, "Color the graph by".
  2. **Ring:** see below.
  3. **Two cards:** "$408.20 Worth it" and "$138.50 Not worth it", each with a small check or cross. They are totals, not buttons.
  4. **"Keep rating" banner:** `sheen-worth-it` with `streak-banner`, `radius-24`, 72px tall. An icon of stacked cards, "Keep rating", "17 purchases are ready", and a 44px `ink` circle with a white arrow. The whole banner is one button and opens 6.1. When nothing is left to rate, it isn't there.
  5. **"All transactions":** a white card, 132px tall, with "19 in December" and the bank picture from 3.1. The month comes from the `today` that `/api/purchases` sends, never from the browser's date. The three little cards above the bank hover up and down by about 5px, slowly and out of step, when the dashboard opens. They stop after 5 seconds (`card-hover`, played twice). It shows a small `ink` circle with a white arrow beside the count, only as a picture to suggest it will open a list later. It isn't a button, doesn't take focus, and doesn't open anything in this version. See "Out of scope for now" at the end of this file.
  6. **"Your recent ratings":** the four most recently rated, in one white card, newest first. A rating changed on 5.4 moves to the top. Ratings saved before the order was kept come after the ordered ones, by purchase date.
- **"Your values":** the last section, full width on `values-purple`, running to the very bottom with no white strip under it. The heading "Your values", then "What feels the most rewarding" under it, then their answers from 2.2 as white tags with an icon, then the large secondary button "Update my values", 26px below them. It is a preview of what's next: it looks normal, is marked `aria-disabled`, and does nothing on tap.
- **Heading:** the page has a heading, "Your dashboard", hidden from the eye (the pictures show none) but not from screen readers. It takes keyboard focus when an ending finishes or is skipped.
- **Endings:** the middle of the ring carries `data-ending-target` on 5.1, 5.2 and 5.3. When an ending starts, the page scrolls to the top first, so the ring sits where the ending expects it.
- **Cards:** white, `radius-24`, `raise-panel`. The space between them is 12 to 16px.

**The ring**

- One piece for each of the seven categories with the most money rated, biggest first, clockwise from the top. Everything else comes last, in one piece that holds every other rated category and the Everything else spending type. That makes eight pieces at most, so the icons never crowd. `ringPieces` in `helpers.js` works out the pieces.
- The size is the money rated in that piece. A piece is never shorter than 8% before the pieces are scaled to fit, and never shorter than 5% after, so very small ones look bigger than they are. The label always says the real numbers.
- Each piece starts with its category's icon, 44px, white, on a wavy shape. The outline is `worth-it-edge` when anything in the category was worth it, and `not-worth-it-edge` when nothing was.
- After the icon comes the worth it part (`worth-it-fill`), then the not worth it part (`not-worth-it-fill`). Each has a 2px outline in its edge color. The green part always comes first.
- **Middle:** "75%", "worth-it rate", "Tap a category to learn more". It is money rated worth it, divided by money rated.
- **Tapping an icon:** the middle shows that category's rate, its name, and "$248.00 of $312.00 worth it". The icon turns `ink` with a white symbol, and its piece gets thicker. A second tap goes back.
- Each icon is a button, spoken as "Shopping: $312.00, 79% worth it".
- It is flat: no shadow under the ring.

**The list**

- Each row is at least 68px tall: the category's icon, the store, the date and category ("Dec 19 · Dining out"), the amount, the rating icon and an arrow. Long store names end in "…".
- **Rating icon:** a 24px circle. A check on `sheen-worth-it`, or a cross on `sheen-not-worth-it-soft`.
- The whole row is one button and opens 5.4. The spoken label is "Rideline, $38.75, Dec 19, Rides, not worth it. See details".
- **After a change on 5.4:** the rate, the ring and the icon are already updated when people come back, and the page is where they left it.
- Left-out purchases and ones nobody rated yet aren't in the list.
- **The numbers in the pictures** come from a few more ratings than the first review gives, so they don't match `sample-data.json`.

### 5.2 Dashboard: Categories view

- 5.1 with "Categories" chosen. Every piece is one color, `graph-blue`, and there is no worth it split.
- **Middle:** "$546.70" (always cents), "rated spending", "5 categories". The count is every category, not the pieces. Tapping an icon shows that category's money, its name, and "57% of rated spending".

### 5.3 Dashboard: No ratings yet

- **When:** nothing is rated. This happens when someone left out every purchase.
- **Ring:** it comes first here. It is empty, in `empty-ring` with an `empty-ring-edge` outline, and gray icons for up to five categories that are waiting. The middle says "No ratings yet", then "Rate a purchase to see your worth-it rate".
- **Banner:** right under the ring, because the money cards are hidden. "Start rating", with "12 purchases are ready". It opens 6.1. After the first rating, it says "Keep rating", as on 5.1.
- **Hidden:** the switch and the two money cards. They appear with the first rating.
- **"Your recent ratings":** one line, "Your ratings will show up here".
- "All transactions" and "Your values" stay.

### 5.4 Dashboard: Purchase details

- **For:** seeing one rated purchase, and changing its rating.
- **Opens from:** a row in the list on 5.1. It slides in over the dashboard (`page-slide-in`). Back returns to 5.1, and the focus goes back to the same row.
- **Top:** a pale tint of the category color with a white sheen across it (`streak-tint`), with the category shape, the store, the amount and the category name. The category can't be changed.
- **Words:** "Would you buy it again?", with the same two rating tiles as 4.3. The rating now has a 3px `ink` outline, a solid corner shape and `aria-pressed`.
- **"Leave out":** a small pill below the tiles. A purchase that is left out drops off the list on 5.1.
- **A tap** changes the rating straight away and says so out loud. Tapping the current rating again clears it, and the purchase goes back to the cards waiting to be rated.
- **After a clear or a leave out:** 5.4 stays open with no tile chosen. Tapping a tile rates the purchase again, and it comes back to the list.
- **List:** Date, Card (masked, last two digits only) and Status.
- **Reduced motion:** no slide.

### 5.5 Dashboard: Settings sheet

- **For:** starting over.
- **Opens from:** the Settings button (44 x 44px, spoken label "Settings") in the dashboard's menu row, top right. The pictures leave it out.
- **Sheet:** a close button and one row, "Start over", which opens 3.8. To change spending types or values, people start over.

---

## 6. Later reviews

People open these from "Keep rating" on 5.1. There is no limit: they can go through every purchase that is ready to rate, and stop when they like.

### 6.1 Later reviews: Rate a purchase

- **For:** rating more purchases, at any pace. It is screen 4.3 with these differences, so build it from the same parts.
- **Menu row:** Back, one continuous progress bar, then a "Done" pill, 44px tall. There are no steps and no graph.
- **Progress bar:** 8px tall, `radius-full`, `ink` on `track`. The width is (reviewed + half a purchase) divided by everything that was ready when the session started. It grows over 0.35 seconds. It's a `progressbar`, spoken as "2 of 17 reviewed".
- **Words:** "Would you buy it again?" Then where they are: "December · 1 of 17".
- **What's in it:** every purchase that isn't rated, in the types people picked, newest first. No pending purchases, refunds or uncategorized ones. A purchase that was left out doesn't come back.
- **Back** takes back the last rating. On the first card it goes to 5.1.
- **"Done"** goes to 6.4. If nothing was rated yet, it goes to 5.1.
- **After the last purchase:** go to 6.4, then 6.5, then 6.6, then 5.1.
- **There is no swipe hint** and no sway. People have done this before.
- **Reduced motion:** the bar jumps to its new width.

### 6.2 Later reviews: Swiping to worth it

- 6.1 while a card is dragged. It works exactly like 4.3.

### 6.3 Later reviews: Older months

- **When:** everything from this month is reviewed. The next purchase is from the month before, and only the month in the line changes: "November · 7 of 17". There is no break or extra screen.

### 6.4 Later reviews: Ending, purchases reviewed

- **Frames in order:** `motion/6.4-to-5.1-later-reviews-ending.png`
- **When:** someone taps "Done", or rates the last purchase. 6.4, 6.5, 6.6 and 5.1 play as one sequence, and nobody has to tap.
- **Look:** built from the same parts as 4.6.
- **Words:** only the badge, which says how many they went through: "10 purchases reviewed". There is no "Nice job!" heading here. Left-out purchases count.
- **Timing:** it opens like 4.6 and stays for `time-finish-count`. The five category shapes circle the badge the whole time, like on 4.1: evenly spaced, 160px from its middle, one turn in 16 seconds (`ring-turn`), and each icon stays upright (`counter-turn`). Then the total shrinks away, and it becomes 6.5.
- **Button:** only "Skip", top right. It goes straight to the move into the dashboard described in 6.6, from any of the three.
- **Reduced motion:** skip 6.4, 6.5 and 6.6. Go to 5.1, and say "10 purchases reviewed. 6 were worth it. $278.39 was well spent. This is your dashboard."

### 6.5 Later reviews: Ending, how many were worth it

- **When:** right after 6.4. If nothing in this session was worth it, skip 6.5 and 6.6, and go from 6.4 to 5.1.
- **Words:** "Nice job!", and the badge says "6 were worth it" ("1 was worth it" for one). The total from 6.4 is gone. Left-out purchases don't count.
- **Coming in:** the badge and confetti stay where they are, and the shapes keep circling without a jump. The total and its words shrink away over 0.2 seconds (`finish-count-out`). Then the new number lands in the middle (`finish-count-in`), its words rise in, and the heading rises in. The number is the same size as on 6.4.
- **Timing:** it stays for `time-finish-worth`. Then it becomes 6.6.

### 6.6 Later reviews: Ending, dollars well spent

- **When:** right after 6.5. It is the last step of the ending.
- **Words:** "Nice job!" stays where it is, and the badge says "$278.39", then "was well spent" below. The amount adds up every purchase rated worth it in this session, always with cents. Left-out purchases don't count.
- **Coming in:** the same swap as on 6.5. Only the badge's words change.
- **Size:** the amount is 60px. It drops to 52px and then 46px for longer amounts, so it always fits inside the badge.
- **Timing:** it stays for `time-finish-stats`, long enough to read.
- **Into the dashboard:** 5.1 is already there, underneath. Over `time-finish-leave`, the shapes and confetti fade, the badge glides up to the middle of the ring (`finish-badge-out`), and it dissolves as the dashboard shows through. Measure the ring's middle and set `--by` to the distance, because a card above the ring, such as 3.7, moves it. The rate and the ring are already updated, and the banner lower down shows how many are left. After the last purchase there is no banner.
- **Only here:** the first review still ends the way 4.6 describes.

---

## Out of scope for now

These come from the dashboard but aren't in this version. Don't build them.

- **All transactions:** the card shows how many there are, but it doesn't open a list yet. Show it with its arrow, but only as a picture: don't make it a button, don't let it take focus, and do nothing on tap.
- **Your values:** there is no details page, and nothing shows whether spending matches the values. The "Update my values" button at the bottom is a preview of what's next: it looks normal, is marked `aria-disabled`, and does nothing on tap. Spending types and values can't be changed after setup: people start over.
- **A Spending page or bottom tabs**
- **Changing a purchase's category,** or making new categories
- **Managing banks,** or adding a second one. "Start over" in Settings ends the connection

---

## Not designed yet

Ask before building any of these.

- The app's name, and the final icon set
- What the app does with the answers from 2.2, beyond saving them and showing them on 5.1
- Whether leaving out covers one purchase, or every one from that store
- Accounts or a login for the app itself
- Desktop and tablet layouts of their own. On an iPad or desktop the phone layout shows in a phone frame (see "Layout" in `.kiro/steering/design-system.md`)
