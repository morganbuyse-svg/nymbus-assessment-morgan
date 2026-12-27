# Screens

One section for each screen. The number matches the picture and the HTML file in `screens/`. Words in quotes are the exact words on screen. Stores, amounts and dates are sample data.

| Part of the app | Screens |
|---|---|
| Introduction | 01, 04 |
| Setup | 06, 07 |
| Bringing in purchases | 08, 09 |
| First review | 10, 11, 24 |
| Dashboard tab | 12, 13, 29, 30 |
| Spending tab | 14, 15, 28, 16, 17, 23 |
| Bank connection | 18, 19 |
| When something goes wrong | 20 to 23, 25 |

The usual path is 01, 04, 06, 07, Plaid's window, 08, 09, 10, 11, 12.

**Retired:** 02 Intro, 03 Look back, 05 Choose values and 27 Practice card. Don't use their numbers again. 09 used to be a separate Last week screen, and 15 used to be its own tab.

---

## Introduction

These rules cover 01 and 04.

- Each screen only needs a tap. "Skip" goes to 06.
- The picture is `picture-xl`. A pause button sits beside Skip, and the choice carries between the two screens.
- **One continuous scene.** The ring of purchase cards on 01 keeps turning into 04 and never restarts.
- Going back shows the finished picture, with no replay.
- With reduced motion on, the finished picture shows, nothing turns and the pause button is hidden.

### 01 Welcome

- **For:** saying what the app believes.
- **Words:** "There's so much in the world. What matters is what's worth it to you."
- **Button:** "Get started" goes to 04.
- **Picture:** violet. Purchase cards spiral out from the center once over `time-welcome`, then keep turning.

### 04 Transform

- **For:** the payoff, and the launch into setup.
- **Words:** "See how your life and finances can transform"
- **Button:** "Let's go" goes to 06. Back goes to 01.
- **Picture, in order:**
  1. The violet of 01 fades to green while the ring keeps turning (`ring-gather`).
  2. The ring cards fly into the center, one after another (`time-gather`).
  3. A lime badge with a solid ink heart lands there. The heart is always `ink` on a lime badge.
  4. The edges of 8 small cards, each a different width and height, fan out behind the badge. This bloom turns slowly, once every 48 seconds.
  5. A light runs once around the badge.
- **On tap:** the badge winds back, then grows until it fills the screen (`time-launch`). 06 opens from the center in a circle and its tiles rise in turn. Skip and reduced motion go straight to 06.

---

## Setup

Setup is two steps, 06 and 07.

- **Progress bar:** it sits in the menu row, between Back and the words "1 of 2". Two bars, each 8px tall with a 6px gap. Finished and current steps are `ink`, the rest are `track`. It's spoken as "Step 1 of 2".
- The progress bar replaces the old "Step 1 of 3" tag.

### 06 Choose categories

- **For:** letting people say which spending is a choice. The app doesn't assume.
- **Words:** "Which of these feel like a choice?" Then "You'll only review the ones you pick. Rent stays out of it."
- **Choices:** Dining out, Shopping, Going out, Rides, Coffee, Subscriptions, Health, Travel, Housing, Groceries, Utilities, Transit, Everything else. The picture shows six picked.
- **Button:** "Next" goes to 07. Back goes to 04. With nothing picked, the button still works: it stays on this screen and shows "Pick at least one to keep going" above the button, spoken as an alert. When this screen opens from the dashboard, there is no progress bar, the button says "Done", and both go back to the dashboard.
- **States:**
  - Each tile has the category's shape and icon, then its name. There is no limit on picks, so nothing fades. Picks are kept when people go back.
  - A picked tile turns white, with a 2.5px `ink` outline and a check. It grows 3% and sets `aria-pressed`.
- **Sizes:** 66px tall, two columns, 14px label. The list scrolls, and its last 28px fade out to show there is more. The button stays in view.
- **Color:** only the shape carries the category color.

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
- **Tag:** "Private and read-only"
- **Words:** "Categorizing your spending"
- **Steps on a white card:** Connected, Collecting (then "Collected"), Sorting. Each is done, in progress or waiting, and that is also spoken.
- **Buttons:** pause only. As soon as the purchases are ready, show 09 in place, with no change of screen. Show 08 for at least 2.5 seconds, so it never flashes. If the bank is slow, go to 22. If nothing came in, go to 25.
- **Picture:** `picture-full`, white to pale blue. A yellow lock lifts open. Masked purchase cards glide in, each one starting before the last has landed. Six category stickers float out and keep drifting a little. The lock closes softly, and a pale blue glow fades out behind it. Everything eases in and out: no bounce, no squash, no slam. One loop takes 6.4 seconds, and it repeats until the purchases are ready.
- **Reduced motion:** the finished, locked picture.

### 09 Count on the lock

- **Frames in order:** `motion/08-to-09-lock.png`
- **For:** giving people one fact, then getting them to their own purchases. This is the end of 08, not a separate screen.
- **What happens:** the loop stops and the shackle drops (`lock-shut`). The keyhole, tag, heading and steps go away. The number lands on the lock (`count-land`), then the words and button rise.
- **Words on the lock:** "6 purchases last week". This is the screen's heading. Don't say that people chose them, because they haven't said so yet. **Below:** "Which ones were worth it to you?"
- **Number:** every purchase from the last 7 days, except refunds.
- **Button:** "Start rating" goes to 10. If there is nothing to review, it says "See my dashboard" and goes to 12.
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

- **Other actions:** the category tag on the card opens 16. There is no Skip. 
- **After the last card:** go to 11.
- **Motion:** a rated card leaves toward its choice (`time-exit`, `ease-exit`). Leave out is screen 24.
- **Spacing:** 28px between the header, steps and card. The next card peeks out behind, at least 28px clear of the buttons.
- **Later reviews** are the same, and also show the tab bar.

### 11 Nice job

- **Frames in order:** `motion/11-to-12-finish.png`
- **For:** a reward, shown once, after the first review only. It plays by itself.
- **Words:** "Nice job!" above a badge that says "3 of 5 worth it to you". There is no other text and no main button.
- **Button:** only "Skip", top right, which goes to 12 straight away.
- **Timing:** confetti and badge play, then after `time-finish` the violet closes in a circle into the gauge on 12 (`finish-close`).
- **State:** if nothing was worth it, the badge counts purchases reviewed instead, such as "5 purchases reviewed".
- **Undo:** the last rating can still be changed on 13.
- **Reduced motion:** skip this screen. Go to 12, and say "Nice job. 5 purchases reviewed. This is your dashboard."
- **Picture:** `picture-full` in violet, with a lime badge. The shapes of the worth-it categories sit around it, and confetti bursts once.

### 24 Leave out, with the shredder

- **Frames in order:** `motion/24-leave-out.png`
- **For:** making "this one doesn't count" quick and satisfying. This is screen 10 while a card is dragged down.
- **What happens:**
  1. Over the first 70px of the drag, the card turns grey and cuts open near its bottom edge. A "Leave out" label shows on the card.
  2. On release past 90px, or from the button or down arrow, the card slides down through the cuts (`time-shred`).
  3. 14 paper clippings pop up from the bottom and fall (`time-clippings`). They never block the next card.
- **How it's built:** the card stays in one piece and slides down inside a clipped window. The cuts are nine tapered wedges in the page color, drawn once on top and never moving. A grey copy of the card fades in over it. Only transform and opacity animate: no mask, no filter, no blur.
- **Reduced motion:** the next card replaces it straight away.

---

## Dashboard tab

These rules cover 12, 13, 29 and 30. There is one layout, whatever the number of ratings. It shows the rate from the first rating on, and says how many ratings it rests on.

### 12 Dashboard

- **For:** showing what was worth it, in one look.
- **Order, top to bottom:**
  1. **Gauge:** "90% worth-it rate", with a legend, "Worth it" and "Not worth it"
  2. **"From 5 ratings":** a tertiary button that opens 13. The number is live
  3. **"Review 5 more":** the primary button. It starts another review
  4. **Total:** "$408 you'd happily spend again", at `number-total` on `sheen-worth-it`, with no other number
  5. **"Share you'd repeat":** one row for each rated category, with its shape, name, percentage and bar
- **Gauge:**
  - Each piece is one rated purchase, sized by amount, and never smaller than 4% so it can be seen and tapped. Worth it comes first, largest first. Draw it with `gaugePiece`.
  - Pieces are 36px thick with 10px corners. Worth it is `sheen-worth-it`, not worth it is `sheen-not-worth-it`.
  - A white knob marks the rate. Sliding, tapping or using the arrow keys selects a purchase and opens 13.
  - It is a `slider` with a spoken value, such as "Field Study Coats, $248.00, not worth it".
- **Bars:** 18px tall with 7px corners. The filled part is the category color with a sheen, and the rest is `tint(color, 0.78)`.
- **Motion:** the knob sweeps to the rate (`time-gauge`), the total rises 14px and fades in, then the bars grow (`time-data`).
- **Background:** plain `surface`, and the page scrolls.

### 13 Dashboard with purchase details

- **For:** looking at one purchase, and changing your mind.
- **What opens:** a `canvas` card with "Field Study Coats", "$248.00 · worth it", previous and next buttons, and "Mark not worth it" (or "Mark worth it").
- **States:** the selected piece grows to 46px thick and the others fade. A changed rating updates the rate, total and bars straight away.
- **Closing:** the "From 5 ratings" button or Escape. The button sets `aria-expanded`.

### 29 No ratings yet

- **When:** someone left out every purchase, so there is no rate to show.
- **Words:** "No ratings yet" inside an empty gauge. The total card says "$643 in December to look back on".
- **Button:** "Review 5 purchases".

### 30 All caught up

- **When:** every purchase in the chosen types is rated.
- **Words:** "You're all caught up", between "From 2 ratings" and the button.
- **Button:** "Add more spending" opens 06, so nobody is stuck. Everything else on the dashboard stays.

---

## Spending tab

One page for all spending. It replaces the old Spending and All tabs.

### 14 Spending

- **For:** where the money went, whether it was worth it, and every purchase behind it.
- **Words:** "December spending". "Manage" (or "Connect a bank") is in the menu row and opens 18 (or 07).
- **Order, top to bottom:**
  1. **"By type":** a donut of the chosen types, largest first, with "$643 so far" in the middle. Slices of 9% or more carry the category's icon. A list beside it names every type and amount
  2. **"Worth it to you":** a donut of the same total, split into Worth it, Not worth it, To review and Left out. The middle says "$408 worth it". Empty groups are hidden. "Review 5 more" (secondary) starts a review
  3. **"Every purchase":** see 15
- **More than six types:** show the five largest, and join the rest as "Other".
- **Donuts:** 152px wide, 23px thick, with small gaps between slices. Each has a label that speaks every slice and its share.
- **Motion:** each donut turns into place once in 0.55 seconds.

### 15 Every purchase

- **For:** the full list, on the same page as 14, below the donuts.
- **Filters:** Everything, To review, Needs a category, Worth it, Not worth it, Left out. Each shows its count, and empty ones are hidden.
- **List:** grouped by week, newest first, with a total for each week.
- **Row:** store, date and status, amount, and a category tag. Tapping the tag opens 16.
- **Statuses:** Pending, Worth it, Not worth it, Left out, To review, Not in review, To sort, Refund.
- **Totals:** the donuts count only the chosen types. Rent, pending purchases and refunds are in the list with their status, and never in the donuts.

### 28 Spending, one type picked

- **When:** someone taps a type or a rating beside a donut.
- **What happens:** its slice grows and the others fade. The middle shows that type's amount and share. The list below shows only those purchases, and its heading becomes the type's name. Tapping it again shows everything.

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
- **Button:** "Disconnect and delete" (secondary) opens 19. Back goes to 14.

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

- **When:** a connected bank asks for a fresh login. This is screen 14 with an alert card above the donuts.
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
- **Sheet:** a close button and two rows: "Change my spending types" and "Start over".
- **Rows:** "Change my spending types" opens screen 06 with the saved picks already chosen. "Start over" opens 19.

---

## Not designed yet

Ask before building any of these.

- The app's name, and the final icon set
- Whether leaving out covers one purchase, or every one from that store
- Accounts or a login for the app itself
- Desktop and tablet layouts
