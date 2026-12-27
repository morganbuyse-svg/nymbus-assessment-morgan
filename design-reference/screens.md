# Screens

One section for each screen. The number matches the picture and the HTML file in `screens/`. Words in quotes are the exact words on screen. Stores, amounts and dates are sample data.

| Part of the app | Screens |
|---|---|
| Introduction | 01 to 04 |
| Setup | 05 to 07 |
| Bringing in purchases | 08, 09 |
| First review | 27, 10, 11, 24 |
| Review tab (dashboard) | 12, 13 |
| Spending tab | 14 |
| All tab | 15 to 17, 23 |
| Bank connection | 18, 19 |
| When something goes wrong | 20 to 23, 25 |

The usual path is 01, 02, 03, 04, 05, 06, 07, Plaid's window, 08, 09, 27, 10, 11, 12.

---

## Introduction

These rules cover 01 to 04.

- Each screen only needs a tap. "Skip" goes to 05.
- The picture is `picture-poster`. A pause button sits beside Skip, and the choice carries between the screens.
- **One continuous scene.** A ring of purchase cards turns clockwise through all four screens and never restarts. Each screen starts from exactly where the last one ended, and turns faster: 90, 60, 40, then 27 seconds a turn.
- Between screens, the ring speeds up over `time-carry` by an extra 32, 48, then 64 degrees, while the background changes color.
- Going back shows the finished picture, with no replay.
- With reduced motion on, the finished picture shows, nothing turns and the pause button is hidden.

### 01 Welcome

- **For:** saying what the app believes.
- **Words:** "There's so much in the world. What matters is what's worth it to you."
- **Button:** "Get started" goes to 02.
- **Picture:** violet. Purchase cards spiral out from the center once over `time-welcome`, then keep turning.

### 02 Intro

- **For:** saying how it helps.
- **Words:** "Take hold of your finances by identifying your values."
- **Button:** "Show me how" goes to 03. Back goes to 01.
- **Picture:** pink. The ring fades back. One large orange card lands with a check, and turns counterclockwise once every 45 seconds.

### 03 Look back

- **For:** showing the main action, judging a purchase.
- **Words:** "Take a close look at what you chose to buy". No supporting text.
- **Button:** "Continue" goes to 04. Back goes to 02.
- **Picture:** orange. The large card keeps turning as it leaves. From its place and angle, two cards slide apart, one with a cross and one with a check.

### 04 Transform

- **For:** the payoff, and the launch into setup.
- **Words:** "And see how your life and finances can transform"
- **Button:** "Start my transformation" goes to 05. Back goes to 03.
- **Picture, in order:**
  1. The two cards from 03 slide together into a deck.
  2. The ring cards fly into the deck, one after another (`time-gather`).
  3. A lime badge with a solid ink heart lands on the deck.
  4. The edges of 8 small cards, each a different width and height, fan out behind the badge. Most of each card stays hidden. This bloom turns slowly, once every 48 seconds.
  5. A light runs once around the badge.
- **On tap:** the badge winds back, then grows until it fills the screen (`time-launch`). 05 opens from the center in a circle and its tiles rise in turn. Skip and reduced motion go straight to 05.

---

## Setup

### 05 Choose values

- **For:** naming what matters before looking at spending.
- **Tag:** "Step 1 of 3", with a count beside it such as "3 of 5 picked".
- **Words:** "What do you value most?" Then "First, take a moment to identify what matters to you. Choose up to five categories; you can change these later."
- **Choices:** 12 tiles in two columns: Home, Good food, Getting around, Health, Entertainment, Technology, Travel, Style, Learning, Friends and family, Giving, Savings.
- **Button:** "Next, pick spending" goes to 06.
- **States:**
  - Nothing is picked at the start, and the button is disabled until one is.
  - A picked tile turns white, with a 2.5px `ink` outline and a check. It grows 3% and sets `aria-pressed`.
  - At five, the other tiles fade and are disabled until one is turned off.
  - Picks are kept when people go back.
- **Sizes:** tiles are 66px tall, with a 14px label.

### 06 Choose categories

- **For:** letting people say which spending is a choice. The app doesn't assume.
- **Tag:** "Step 2 of 3"
- **Words:** "Which of these feel like a choice?" Then "You'll only review the ones you pick. Rent stays out of it."
- **Choices:** Dining out, Shopping, Going out, Rides, Coffee, Subscriptions, Health, Travel, Housing, Groceries, Utilities, Transit, Everything else. The picture shows six picked.
- **Button:** "Next, bring in purchases" goes to 07. Back goes to 05.
- **States:**
  - Tiles are the same component as 05: the category's shape and icon, then its name. No limit on picks, so nothing fades.
  - A picked tile turns white, with a 2.5px `ink` outline and a check. It grows 3% and sets `aria-pressed`.
- **Sizes:** the same as 05: 66px tall, two columns, 14px label. The list scrolls, and its last 28px fade out to show there is more. The button stays in view.
- **Color:** only the shape carries the category color.

### 07 Connect

- **For:** bringing in purchases safely.
- **Tag:** "Step 3 of 3"
- **Words:** "Connect with Plaid". Then "Bring in your week, history and transactions, using our secure integration partner, Plaid. Your bank login never reaches this app."
- **Three points on the picture:** "Read-only", "Masked accounts", "Yours to delete". They are real text, read as a list.
- **Buttons:** "Choose my bank" opens Plaid's window. If that works, go to 08. If not, go to 20 or 21. "Try sample data" (tertiary) loads the sample purchases and goes to 08.
- **Picture:** mostly white. Four purchase cards stream out of a blue bank once, growing as they go.

---

## Bringing in purchases

### 08 Importing

- **For:** making the wait clear and calm.
- **Tag:** "Private and read-only"
- **Words:** "Categorizing your spending"
- **Steps on a white card:** Connected, Collecting (then "Collected"), Sorting. Each is done, in progress or waiting, and that is also spoken.
- **Buttons:** pause only. When the purchases are ready, go to 09. If the bank is slow, go to 22. If nothing came in, go to 25.
- **Picture:** `picture-full`, white to pale blue. A yellow lock lifts open. Masked purchase cards glide in, each one starting before the last has landed. Six category stickers float out and keep drifting a little. The lock closes softly, and a pale blue glow fades out behind it. Everything eases in and out: no bounce, no squash, no slam. One loop takes 6.4 seconds, and it repeats until the purchases are ready.
- **Reduced motion:** the finished, locked picture.

### 09 Last week

- **For:** giving people something before asking for anything.
- **Words, on the badge:** "6 purchases in the last week". This is the screen's heading. Don't say that people chose them, because they haven't said so yet.
- **Number:** every purchase from the last 7 days, except refunds.
- **Button:** "Classify my choices" goes to 27 the first time, and to 10 after that. If there is nothing to review, it says "See my dashboard" and goes to 12.
- **Picture:** `picture-full` in lime. A violet badge with 18 rounded spikes spins in once (`time-badge`). A light runs once around its edge and ends in a small sparkle. The badge then turns once every 60 seconds while its words stay still. It has a pause button.

---

## First review

### 27 Practice card

- **For:** teaching the swipe in a few seconds. It's shown once, just before the first review.
- **Tag:** "Practice", with the same five steps below the heading, all empty.
- **Words:** "Swipe right if it was worth it, left if not"
- **Card:** the same card as 10, with a made-up purchase: "Movie night", "$24.00", and "This one doesn't count" in place of the date. The category tag is plain text here, with no arrow. A hand with two arrows sits bottom right. The first real purchase peeks out behind.
- **Motion:** after half a second the card sways right with the "Worth it" label showing, then left with "Not worth it". The matching button grows 5% each time. It plays once, in 4.2 seconds, then rests. It stops as soon as the person touches the card.
- **Moving on:** any swipe, button or arrow key goes to 10, with the same motion as a real rating. "Skip practice" (tertiary) goes there straight away.
- **Never saved:** the practice rating isn't stored and isn't in any total, and it can't be undone.
- **Reduced motion:** the card stays still. The words, hand and buttons say the same thing.

### 10 First review

- **For:** judging one purchase at a time.
- **Tag:** "1 of 5", with five progress steps below the heading.
- **Words:** "Would you buy it again?" At the bottom: "Swipe the card, or use the buttons".
- **What's in it:** the first review is the newest purchase from each of five different discretionary categories, newest first. If there are fewer than five categories, fill in with the next most recent purchases. No pending purchases, refunds or uncategorized ones. With fewer than five purchases, use however many there are. Later reviews take the five most recent unrated purchases, with no category rule.
- **Rating:**

| Rating | Swipe | Key | Button |
|---|---|---|---|
| Worth it | Right | Right arrow | "Worth it" |
| Not worth it | Left | Left arrow | "Not worth it" |
| Leave out | Down | Down arrow | "Leave out" |

- **Other actions:** the category tag on the card opens 16. There is no Skip. "Undo last" appears after the first rating.
- **After the last card:** go to 11.
- **Motion:** a rated card leaves toward its choice (`time-exit`, `ease-exit`). Leave out is screen 24.
- **Spacing:** 28px between the header, steps and card. The next card peeks out behind, at least 28px clear of the buttons.
- **Later reviews** are the same, and also show the tab bar.

### 11 Nice job

- **For:** a reward, shown once, after the first review only.
- **Tag:** "5 of 5"
- **Words, on the badge:** "3 purchases worth it to you". **Heading:** "Nice job! $408 went to things you value." Then "See the rest on your dashboard."
- **Button:** "See my dashboard" goes to 12. Back returns to the last purchase.
- **State:** if nothing was worth it, the badge counts purchases reviewed instead, and the words stay kind.
- **Picture:** `picture-xl` in violet, with a lime badge. The shapes of the worth-it categories sit around it, and confetti bursts once.

### 24 Leave out, with the shredder

- **For:** making "this one doesn't count" quick and satisfying. This is screen 10 while a card is dragged down.
- **What happens:**
  1. Over the first 70px of the drag, the card turns grey and soft cuts open near its bottom edge. A "Leave out" label shows on the card.
  2. On release past 90px, or from the button or down arrow, the card slides down through the cuts (`time-shred`).
  3. 22 paper clippings pop up from the bottom and fall (`time-clippings`). They never block the next card.
- **How it's built:** the card stays in one piece and slides behind a fixed mask, `.shred-mask` in `motion.css`. The mask is nine tapered slits, hair-thin at the top and up to about 20px wide lower down, with blurred edges. There is no visible line.
- **Reduced motion:** the next card replaces it straight away.

---

## Review tab

### 12 Dashboard

- **For:** showing what was worth it, in one look.
- **Order, top to bottom:**
  1. **Gauge:** "90% worth-it rate", with a legend, "Worth it" and "Not worth it"
  2. **"Purchase details":** a tertiary button that opens 13
  3. **"Review 5 more":** the primary button. It starts another review
  4. **Total:** "$408 you'd happily spend again", at `number-total` on `sheen-worth-it`, with no other number
  5. **"Share you'd repeat":** one row for each rated category, with its shape, name, percentage and bar
- **Gauge:**
  - Each piece is one rated purchase, sized by amount. Worth it comes first, largest first. Draw it with `gaugePiece`.
  - Pieces are 36px thick with 10px corners. Worth it is `sheen-worth-it`, not worth it is `sheen-not-worth-it`.
  - A white knob marks the rate. Sliding, tapping or using the arrow keys selects a purchase and opens 13.
  - It is a `slider` with a spoken value, such as "Field Study Coats, $248.00, not worth it".
- **Bars:** 18px tall with 7px corners. The filled part is the category color with a sheen, and the rest is `tint(color, 0.78)`.
- **Motion:** the knob sweeps to the rate (`time-gauge`), the total rises 14px and fades in, then the bars grow (`time-data`).
- **Before five ratings:** in place of the gauge, show the rated shapes, the total, and how many ratings are left.
- **Background:** plain `surface`, and the page scrolls.

### 13 Dashboard with purchase details

- **For:** looking at one purchase, and changing your mind.
- **What opens:** a `canvas` card with "Field Study Coats", "$248.00 · worth it", previous and next buttons, and "Mark not worth it" (or "Mark worth it").
- **States:** the selected piece grows to 46px thick and the others fade. A changed rating updates the rate, total and bars straight away.
- **Closing:** the "Purchase details" button or Escape. The button sets `aria-expanded`.

---

## Spending tab

### 14 Spending

- **For:** where the money went, by category.
- **Words:** "Where it went", with a switch between "Discretionary" and "Everything".
- **Order, top to bottom:**
  1. **Ring chart**, with "Discretionary $643 December so far" in the middle
  2. **Category rows**, largest first: name, amount, share, number of purchases, bar
  3. **"Not in the total above":** Not on your list, Still pending, Needs a category, Refunds. Each has its reason and amount
  4. **"Make a new category"** opens 17
- **Bars:** the largest category is full width, and the others are drawn relative to it.
- **Motion:** the ring turns into place once in 0.55 seconds, and the bars grow (`time-data`).
- **Spoken:** the ring has a label that lists every category and its share.

---

## All tab

### 15 All

- **For:** every purchase this month, each with a category that can be changed.
- **Tag:** "Checking ••42 and Card ••17". **Heading:** "All of December". "Manage" opens 18.
- **Filters:** Everything, To review, Needs a category, Worth it, Not worth it, Left out. Each shows its count, and empty ones are hidden.
- **List:** grouped by week, newest first, with a total for each week.
- **Row:** store, date and status, amount, and a category tag. Tapping the tag opens 16.
- **Statuses:** Pending, Worth it, Not worth it, Left out, To review, Not in review, To sort, Refund.

### 16 Change category

- **For:** fixing a category the app got wrong.
- **Sheet:** "Change category", then the store and amount, then all 13 categories in two columns. The current one is outlined.
- **Buttons:** picking a category saves it and closes the sheet. "Make a new category" opens 17. Close changes nothing.
- **Result:** totals in every tab update straight away.

### 17 New category

- **For:** making a category of your own. **Not in the first version. Custom categories come later.**
- **Sheet:** a live preview, then Name, Color (12 swatches, or "Or choose any color"), and Icon.
- **Buttons:** "Save category" creates it and gives it to the purchase that was open. It is disabled until there is a name. Back goes to 16.
- **Color:** pick `ink` or white text, whichever has more contrast on the chosen color. Use `contrast` in `helpers.js`.

---

## Bank connection

### 18 Manage bank

- **For:** seeing what the app keeps, and leaving.
- **Words:** the bank's name. Then "Read-only, through Plaid. Updated today."
- **Two cards side by side:**

| "We keep" | "We never keep" |
|---|---|
| Store name | Bank login |
| Amount | Full account numbers |
| Date | Store locations |
| Category | |

- **Look:** plain lists with thin dividers. No tags or chips.
- **Button:** "Disconnect and delete" (secondary) opens 19. Back goes to 15.

### 19 Delete data

- **For:** making sure before something that can't be undone.
- **Words:** "Delete everything?" Then "This ends the bank connection and removes your purchases, categories and ratings. It can't be undone."
- **Buttons:** "Yes, delete my data" deletes it and returns to the start. "Keep my data" and close go back to 18.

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

### 23 Needs login

- **When:** a connected bank asks for a fresh login. This is screen 15 with an alert card above the filters.
- **Words:** "Your bank needs a fresh login". Then "New purchases are paused. Your ratings are safe."
- **"Log in with Plaid"** opens Plaid's window for the same bank. Purchases and ratings stay as they were.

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
- **Sheet:** a close button and three rows: "Change my values", "Change my spending types" and "Start over".
- **Rows:** "Change my values" opens screen 05 and "Change my spending types" opens screen 06, each with the saved picks already chosen. "Start over" opens 19.

---

## Not designed yet

Ask before building any of these.

- The app's name, and the final icon set
- How the dashboard uses the chosen values, if it does
- Whether leaving out covers one purchase, or every one from that store
- Accounts or a login for the app itself
- Desktop and tablet layouts
