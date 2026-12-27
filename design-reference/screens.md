# Screens

One section for each screen. The number matches the picture and the HTML file in `screens/`. Words in quotes are the exact words on screen. Stores, amounts and dates are sample data.

The app has five parts, and each part has its own spec.

| Spec | Screens |
|---|---|
| Welcome and introduction | 01, 02, 04 |
| Onboarding | 05, 06 |
| Plaid connection | 07, 19, 20, 21, 22, 25, 26 |
| Reviews, first and later ones | 08, 09, 10, 11, 24 |
| Dashboard | 12, 29, 30, 31, Settings sheet |

The usual path is 01, 02, 04, 05, 06, 07, Plaid's window, 08, 09, 10, 11, 12.

**The first version is small on purpose.** After setup and the first review, the app is the dashboard, plus a details page for each rated purchase. There is no Spending page and there are no bottom tabs.

**Retired:** 03, 13 to 18, 23, 27, 28, 32 and 33. Their files are gone. Don't build them, and don't use their numbers again. 05 and 06 traded places on December 26, so `05-choose-values`, `05-what-feels-rewarding` and `06-choose-categories` are old file names. So is `09-last-week`.

---

## Introduction

These rules cover 01, 02 and 04.

- Each screen only needs a tap. "Skip" goes to 05.
- The picture is `picture-xl`. A pause button sits beside Skip, and the choice carries across all three.
- **One continuous scene.** The ring of purchase cards on 01 keeps turning through 02 and 04, and never restarts.
- Going back shows the finished picture, with no replay.
- With reduced motion on, the finished picture shows, nothing turns and the pause button is hidden.

### 01 Welcome

- **For:** saying what the app believes.
- **Words:** "There's so much in the world. What matters is what's worth it to you."
- **Button:** "Get started" goes to 02.
- **Picture:** violet. Purchase cards spiral out from the center once over `time-welcome`, then keep turning.

### 02 Intro

- **For:** what people do in the app. 01 is the idea, 02 is how it works, and 04 is what people get from it.
- **Words:** "Sort last week's purchases by what was worth it to you."
- **Button:** "Show me how" goes to 04. Back goes to 01.
- **Picture, in order:**
  1. The violet of 01 fades to pink. The ring speeds up a little (`ring-speed-up-intro`), and fades to 42% so it sits behind.
  2. One large orange card lands in the middle (`card-land`), then turns slowly the other way.
  3. A lime check pops onto its corner (`shape-pop-in`).

### 04 Transform

- **For:** the payoff, and the launch into setup.
- **Words:** "Knowing what you value can change how you spend and live."
- **Button:** "Let's go" goes to 05. Back goes to 02.
- **Picture, in order:**
  1. The pink of 02 fades to green while the ring keeps turning (`ring-speed-up-transform`). The orange card fades out with the pink. Only the ring's own cards move into the badge.
  2. The ring cards fly into the center, one after another (`time-gather`).
  3. A lime badge with a solid ink heart lands there. The heart is always `ink` on a lime badge.
  4. Eight cards fan out behind the badge. They are all 78 x 120px and exactly 45 degrees apart, so the shape is symmetrical. This bloom turns slowly, once every 48 seconds.
  5. A light runs once around the badge.
- **On tap:** the badge winds back, then grows until it fills the screen (`time-launch`). 05 opens from the center in a circle and its tiles rise in turn. Skip and reduced motion go straight to 05.

---

## Setup

Setup is three steps, 05, 06 and 07.

- **Progress bar:** it sits in the menu row, between Back and the words "1 of 3". Three bars, each 8px tall with a 6px gap. Finished and current steps are `ink`, the rest are `track`. It's spoken as "Step 1 of 3".
- The progress bar replaces the old "Step 1 of 3" tag.

### 05 Choose categories

- **For:** letting people say which spending is discretionary.
- **Words:** "Which of these feel like a choice?" Then "This is your discretionary spending: things you buy by choice. We picked the usual ones, and you can change them anytime." The change is in the Settings sheet.
- **Choices:** Dining out, Fast food, Coffee, Going out, Shopping, Clothes, Electronics, Books, Games, Rides, Subscriptions, Gifts and giving, Home goods, Personal care, Fitness, Pets, Health, Travel, Groceries, Housing, Utilities, Gas and parking, Transit, Everything else. That is 24, in this order. "No category" never shows here.
- **Already picked the first time:** the first 12, from Dining out to Gifts and giving. People can add or remove any of them.
- **Button:** "Next" goes to 06. Back goes to 04. With nothing picked, the button still works: it stays on this screen and shows "Pick at least one to keep going" above the button, spoken as an alert. When this screen opens from the dashboard, there is no progress bar, the button says "Done", and both go back to the dashboard.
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

### 06 What feels rewarding

- **For:** what matters to people, asked right after they choose their spending.
- **Words:** "What feels the most rewarding?" Then "Pick anything you're glad to spend on. You can change these later."
- **Choices:** Home, Good food, Getting around, Health, Entertainment, Technology, Travel, Style, Learning, Friends and family, Giving, Savings. The picture shows three picked.
- **Button:** "Next" goes to 07. Back goes to 05. With nothing picked, it works the same way as 05.
- **States:** the same tiles, picked look and sizes as 05. There is no maximum, so nothing fades. A line above the button says "3 picked" and is spoken. With nothing picked, it says "Pick as many as you like".
- **Picks:** saved with the setup answers, and kept when people go back.
- **What the answers do:** save them with the setup answers. They are meant to count toward what is worth it, and how is still open. Don't calculate or show anything from them yet.

### 07 Connect

- **For:** bringing in purchases safely.
- **Words:** "Connect with Plaid". Then "Bring in your purchases. Your bank login goes to Plaid, never to us."
- **Three points on the picture:** "Read-only", "Masked accounts", "Yours to delete". They are real text, read as a list.
- **Buttons:** "Choose my bank" opens Plaid's window. If that works, go to 08. If not, go to 20 or 21. "Try sample data" (tertiary) loads the sample purchases and goes to 08.
- **Picture:** mostly white. Four purchase cards stream out of a blue bank once, growing as they go.

---

## Bringing in purchases

### 08 Importing

- **For:** making the wait clear and calm.
- **Words:** "Categorizing your spending", centered. Nothing else is written on the screen.
- **Progress:** no bars and no text. The animation shows the wait. A hidden `progressbar` still speaks each step to screen readers: "Connecting your bank", "Getting your purchases", then "Sorting them into types".
- **Buttons:** pause only. As soon as the purchases are ready, show 09 in place, with no change of screen. Show 08 for at least 2.5 seconds, so it never flashes. If the bank is slow, go to 22. If nothing came in, go to 25.
- **Picture:** `picture-full` in violet, with the same lime badge as 04 and 11. The words sit on top of it in white, near the bottom, and the violet gets a little darker behind them.
  1. The badge spins in (`badge-spin-in`) with an open `ink` lock on it. It is the same size and in the same place as the count badge on 09 (224px, scaled 1.22).
  2. White purchase cards drop into the lock, one every 0.9 seconds (`sort-card-in`). The lock swells a little as each one lands (`sort-lock-swell`).
  3. Category shapes pop out from behind the badge, one every 0.4 seconds (`sort-shape-out`), then circle it slowly and stay upright, once every 44 seconds (`sort-orbit`).
  4. Cards keep dropping until the purchases are ready.
- **Reduced motion:** the badge, the lock and all six shapes, still. No cards.

### 09 Count on the lock

- **Frames in order:** `motion/08-to-09-lock.png`
- **For:** giving people one fact, then getting them to their own purchases. This is the end of 08, not a separate screen.
- **What happens, in order:** the cards stop. The lock clicks shut and shrinks away (`sort-lock-done`). The badge stays the same size. The number lands on it (`count-land`, after 0.85 seconds) with three small sparkles. Then the words and button rise.
- **Words on the badge:** "6 purchases last week". This is the screen's heading. Don't say that people chose them, because they haven't said so yet. **Below, centered:** "Which ones were worth it to you?" Then "We'll start by sorting five and see where your money feels well spent.", which explains the "1 of 5" on 10. The number is live, and the line is left out when there is only one.
- **Number:** every purchase from the last 7 days, except refunds.
- **Button:** "Start sorting" goes to 10. If there is nothing to review, it says "See my dashboard" and goes to 12.
- **Reduced motion:** the finished picture shows straight away.

---

## First review

### 10 First review

- **For:** judging one purchase at a time.
- **Tag:** "1 of 5", with five progress steps below the heading.
- **Words:** "Would you buy it again?"
- **What's in it:** the five most recent discretionary purchases, newest first, kept varied: one per store, at most two from one category, and subscriptions only when nothing else is left. If that gives fewer than five, relax the rules in reverse order. No pending purchases, refunds or uncategorized ones. With fewer than five purchases, use however many there are. Later reviews follow the same rules.
- **Teaching the swipe:** there's no practice screen. On the first card of the first review, the real card sways right with the "Worth it" label showing, then left with "Not worth it" (`practice-card-sway`, once, 4.2 seconds, after half a second). The matching button grows 5%. It stops as soon as the person touches the card, a button or a key, and it never plays again. With reduced motion, the card stays still and one line says "Swipe the card, or use the buttons".
- **Rating buttons:** two tiles side by side, 92px tall, `radius-26`. "Not worth it" is lavender with a cross, and "Worth it" is `sheen-worth-it` with a check. Each has a category-style shape in its top right corner that runs off the edge. As the card is dragged toward a tile, the tile grows up to 6%, and its shape turns up to 24 degrees and grows up to 14%.
- **"Leave out":** a small pill centered below the tiles, 44px tall. "Undo" sits to its left after the first rating.
- **Rating:**

| Rating | Swipe | Key | Button |
|---|---|---|---|
| Worth it | Right | Right arrow | "Worth it" |
| Not worth it | Left | Left arrow | "Not worth it" |
| Leave out | Down | Down arrow | "Leave out" |

- **Category tag:** a label, not a button. There is no Skip.
- **After the last card:** go to 11.
- **Motion:** a rated card leaves toward its choice (`time-exit`, `ease-exit`). Leave out is screen 24.
- **Spacing:** 24px between the header, steps and card, and 40px under "Leave out". The next card peeks out behind, at least 28px clear of the buttons.
- **Later reviews** are the same, with a Back button in the menu row that returns to 12. Ratings already given are kept.

### 11 Nice job

- **Frames in order:** `motion/11-to-12-finish.png`
- **For:** a reward, shown once, after the first review only. It plays by itself.
- **Words:** "Nice job!" above a badge that says "3 of 5 worth it to you". There is no other text and no main button.
- **Button:** only "Skip", top right, which goes to 12 straight away.
- **Timing:** it eases in. When the last card has left, the violet opens as a circle from the middle in 0.7 seconds (`finish-open`), the badge spins in, and the confetti bursts at 0.55 seconds. Then after `time-finish` the violet closes in a circle into the gauge on 12 (`finish-close`).
- **State:** if nothing was worth it, the badge counts purchases reviewed instead, such as "5 purchases reviewed".
- **Changing your mind:** any rating can be changed later, from the table on 12.
- **Reduced motion:** skip this screen. Go to 12, and say "Nice job. 5 purchases reviewed. This is your dashboard."
- **Picture:** `picture-full` in violet, with a lime badge. The shapes of the worth-it categories sit around it, and confetti bursts once.

### 24 Leave out, with the shredder

- **Frames in order:** `motion/24-leave-out.png`. They still show a small arrow on the category tags. Leave it off.
- **For:** making "this one doesn't count" quick and satisfying. This is screen 10 while a card is dragged down.
- **What happens:**
  1. Over the first 70px of the drag, the card turns grey and cuts open near its bottom edge. A "Leave out" label shows on the card.
  2. On release past 90px, or from the button or down arrow, the card slides down through the cuts (`time-shred`).
  3. 14 paper clippings pop up from the bottom and fall (`time-clippings`). They never block the next card.
- **How it's built:** the card stays in one piece and slides down inside a clipped window. The cuts are nine tapered wedges in the page color, drawn once on top and never moving. A grey copy of the card fades in over it. Only transform and opacity animate: no mask, no filter, no blur.
- **Reduced motion:** the next card replaces it straight away.

---

## Dashboard

These rules cover 12, 29 and 30. Screen 31 opens from 12. There is one layout, whatever the number of ratings. It shows the rate from the first rating on.

### 12 Dashboard

- **For:** inviting the next rating, then showing what was worth it.
- **Three parts, top to bottom, and nothing else:**
  1. **The next cards, with "Review 5 more":** the main action, so it comes first. The front card is the real next purchase, drawn like a review card: category color, a large category shape top right, then the store, amount and date bottom left. It is 320px tall and as wide as the page allows, with `radius-32`. Two more cards peek out above it by 13px each. All three tuck behind the primary button. Tapping the cards or the button starts another review. For screen readers and the keyboard, the button does it alone and the cards are decoration
  2. **Gauge:** "90% worth-it rate", with a legend, "Worth it" and "Not worth it"
  3. **"Your rated purchases":** a table of the discretionary purchases people rated, newest first
- **Gauge:**
  - Each piece is one rated purchase, sized by amount, and never smaller than 4% so it can be seen. Worth it comes first, largest first. Draw it with `gaugePiece`.
  - Pieces are 36px thick with 10px corners. Worth it is `sheen-worth-it`, not worth it is `sheen-not-worth-it`. A white knob marks the rate.
  - It is a picture with a spoken label, such as "90% worth-it rate". It can't be dragged or tapped.
- **Table row:** at least 68px tall, on `canvas` with `radius-22` corners and thin lines between rows. It has the category's icon tile, the store, the date and category ("Dec 19 · Dining out"), the amount, the rating icon and an arrow. Long store names end in "…".
- **Rating icon:** a 24px circle, for looks only. A check on `sheen-worth-it`, or a cross on lavender.
- **Tapping a row:** the whole row is one button and opens 31. The 18px arrow at the end says so. The spoken label is "Rideline, $38.75, Dec 19, Rides, not worth it. See details".
- **After a change on 31:** the rate, the gauge and the icon are already updated when people come back, and the page is where they left it.
- **Not in the table:** purchases nobody rated yet, and ones that were left out.
- **Motion:** the knob sweeps to the rate (`time-gauge`), and the cards rise 14px and fade in.
- **Background:** plain `surface`, and the page scrolls, with 40px under the table.

### 29 No ratings yet

- **When:** someone left out every purchase, so there is no rate to show.
- **Words:** "No ratings yet" inside an empty gauge.
- **Button:** "Review 5 purchases", with the next cards tucked behind it at the top, as on 12. The empty gauge is second.
- **"Your rated purchases":** an empty table. Two gray placeholder rows, then "Nothing rated yet" and "Rate your first five and they'll land here." The gray rows are decoration, so screen readers skip them.

### 30 All caught up

- **When:** every purchase in the chosen types is rated.
- **Words:** "You're all caught up", between the legend and the button. With no cards to show, the gauge comes first here.
- **Button:** "Add more spending" opens 05, so nobody is stuck. The table stays.

### 31 Purchase details

- **For:** seeing one rated purchase, and changing its rating.
- **Opens from:** a row in the table on 12. It slides in over the dashboard (`page-slide-in`). Back returns to 12, and the focus goes back to the same row.
- **Top:** a pale tint of the category color, with the category shape, the store, the amount and the category name. The category can't be changed.
- **Words:** "Would you buy it again?", with the same two rating tiles as 10. The rating now has a 3px `ink` outline, a solid corner shape and `aria-pressed`.
- **"Leave out":** a small pill below the tiles. A purchase that is left out drops off the table on 12.
- **A tap** changes the rating straight away and says so out loud. Tapping the current rating again clears it, and the purchase goes back to the cards waiting to be rated.
- **List:** Date, Card (masked, last two digits only) and Status.
- **Reduced motion:** no slide.

---

## Starting over

### 19 Delete data

- **For:** making sure before something that can't be undone.
- **Words:** "Delete everything?" Then "This ends the bank connection and removes your purchases, categories and ratings. It can't be undone."
- **Buttons:** "Yes, delete my data" deletes it and returns to the start. "Keep my data" and close go back to 12.

---

## When something goes wrong

These rules cover 20, 21, 22, 25 and 26.

- The picture is `picture-standard`. The words say what happened, and the primary button always says "Try again".
- Buttons stay at the bottom, whatever the length of the text.
- "Try sample data" is offered on every screen except 26.

### 20 Plaid closed

- **When:** the person closes Plaid's window before finishing.
- **Words:** "No bank connected yet". Then "Plaid closed before you finished, so nothing was imported. Pick up again whenever you're ready."
- **"Try again"** opens Plaid's window.

### 21 Connection error

- **When:** Plaid or the bank reports an error.
- **Words:** "That didn't connect". Then "Something went wrong between Plaid and your bank. Nothing was imported, so it's safe to try again."
- **"Try again"** opens Plaid's window. Never show the raw error.

### 22 Bank slow

- **When:** the bank is connected, but its purchases haven't arrived.
- **Words:** "Your bank is taking its time". Then "You're connected. Some banks need a few minutes to send purchases, and there's no need to log in again."
- **"Try again"** checks for purchases, without a new login.

### 25 No purchases

- **When:** the bank connected, but there is nothing from this week.
- **Words:** "Nothing from this week yet". Then "Your bank connected fine. New purchases will show up here as you spend."
- **Buttons:** "Try again" checks again. "Connect a different bank" (secondary) opens Plaid's window. "Try sample data" is tertiary.

### 26 Server not answering

- **When:** our own server doesn't answer within 15 seconds, fails, or answers in a shape the app can't read, during setup or import.
- **Words:** "We couldn't reach the app". Then "Nothing was imported, and your picks are saved on this device. Check your connection, then try again."
- **Picture:** none of its own yet. It reuses the picture from screen 21.
- **Buttons:** only "Try again", which repeats the action that failed. There is no "Try sample data", because sample data also comes from the server.

---

## Settings sheet

- **For:** changing answers from setup, and starting over.
- **Opens from:** the Settings button (44 x 44px, spoken label "Settings") in the dashboard's menu row.
- **Sheet:** a close button and three rows: "Change what feels rewarding", "Change my spending types" and "Start over".
- **Rows:** "Change what feels rewarding" opens 06 and "Change my spending types" opens 05, each with the saved picks already chosen and no progress bar. The button says "Done". "Start over" opens 19.

---

## Not designed yet

Ask before building any of these.

- The app's name, and the final icon set
- What the app does with the answers from 06, beyond saving them
- Whether leaving out covers one purchase, or every one from that store
- Accounts or a login for the app itself
- Desktop and tablet layouts
