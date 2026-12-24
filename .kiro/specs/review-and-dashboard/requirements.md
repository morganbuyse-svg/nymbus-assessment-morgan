# Requirements Document

## Introduction

Worth It lets someone decide whether each discretionary purchase was worth it to them, then shows where their money matches what they value. In the first review, the person goes through five recent discretionary purchases from five different categories (the newest from each), one at a time, by swiping or with buttons, then sees a "nice job" reward and a dashboard. The experience is rewarding and never punitive.

This spec covers epics 2 and 3 in `docs/epics.md`, and screens 10, 11, 12, 13 and 24 in `design-reference/screens.md`. It also sets up the app and its small server, `/api/purchases` and the masking gate, so it runs from a fresh clone on sample data (`data/sample-transactions.json`) with no keys. Intro, setup, Plaid, the Spending tab, the All tab and changing a purchase's category are covered elsewhere. Until the Spending and All tabs are built, the tab bar is hidden everywhere, so nothing on screen leads nowhere.

## Glossary

- **Review_Screen**: Screen 10, where one purchase at a time is judged.
- **Review_Card**: The card on the Review_Screen that shows one purchase.
- **Nice_Job_Screen**: Screen 11, the reward shown after the first review.
- **Dashboard**: Screen 12, the page showing the worth-it rate, total and category bars.
- **Purchase_Details**: Screen 13, the card on the Dashboard that shows one rated purchase.
- **Gauge**: The half-circle on the Dashboard made of one piece for each rated purchase, with a knob at the worth-it rate.
- **Discretionary_Purchase**: A purchase that is not pending, not a refund, and has a category in the Discretionary_Categories.
- **Discretionary_Categories**: The categories the person marked as discretionary in setup. Until setup is built, they are Dining out (`dining` in the data), Shopping, Going out, Rides, Coffee and Subscriptions.
- **Rating**: One of three outcomes for a purchase: Worth it, Not worth it, or Left out.
- **Rated_Purchase**: A purchase whose Rating is Worth it or Not worth it. Left-out purchases are not Rated_Purchases.
- **Worth_It_Rate**: Money in Worth it Rated_Purchases divided by money in all Rated_Purchases, shown as a whole percent.
- **Worth_It_Total**: The sum of amounts of Worth it Rated_Purchases.
- **Review_Set**: The Discretionary_Purchases shown in one review, at most 5. Its purchase IDs are saved when the review starts.
- **First_Review**: The first Review_Set a person goes through.
- **Later_Review**: Any Review_Set after the First_Review.
- **Unfinished_Later_Review**: A Later_Review that has been started and still has unrated purchases.
- **Rating_Store**: The browser storage that keeps Ratings and Review_Sets. The server stores no personal data.
- **Sample_Data**: The purchases in `data/sample-transactions.json`, served through `/api/purchases`.
- **Reduced_Motion**: The person's operating system setting to reduce motion.
- **Server**: The one small Node app that serves the built screens and the `/api` routes.
- **Masking_Gate**: The one server function every purchase passes through before it leaves the Server.
- **Approved_Fields**: `id`, `store`, `amount`, `date`, `category`, `isRefund`, `needsCategory`, `pending` and `account`, as listed in the data and privacy steering rules.
- **Missing_Purchase**: A purchase ID saved in a Review_Set that is not in the latest purchase list from `/api/purchases`.
- **System**: The Worth It app, including its screens and the Server.

## Requirements

### Requirement 1: Choose what to review

**User Story:** As someone getting serious about my finances, I want to review only my recent discretionary purchases, so that the review is about choices I made.

#### Acceptance Criteria

1. WHEN the First_Review starts, THE System SHALL pick the newest Discretionary_Purchase from each discretionary category that has one, keep the five whose purchases are most recent, and use them as the Review_Set, newest first.
2. IF the First_Review has fewer than five categories with an eligible purchase, THEN THE System SHALL fill the Review_Set with the next most recent eligible Discretionary_Purchases not already chosen, until it has five or no eligible purchases remain, and order the whole Review_Set newest first.
3. WHEN two Discretionary_Purchases have the same date, THE System SHALL order them by their position in the Sample_Data file.
4. THE System SHALL exclude pending purchases, refunds, purchases that need a category, and purchases outside the Discretionary_Categories from the Review_Set.
5. IF fewer than five Discretionary_Purchases exist, THEN THE System SHALL build the Review_Set from all of them.
6. THE Review_Screen SHALL NOT offer a Skip action.
7. THE System SHALL read purchases only through `/api/purchases`, using only the approved fields in the data and privacy steering rules.
8. THE System SHALL show the category `dining` as "Dining out".

### Requirement 2: Show one purchase at a time

**User Story:** As a reviewer, I want to see one purchase at a time with my progress, so that each judgment feels quick and focused.

#### Acceptance Criteria

1. THE Review_Screen SHALL show a tag "N of M" above the heading, where N is the position of the current Review_Card and M is the size of the Review_Set.
2. THE Review_Screen SHALL show M progress steps below the heading, with the steps for completed cards filled.
3. THE Review_Screen SHALL show the heading "Would you buy it again?" and the hint "Swipe the card, or use the buttons".
4. THE Review_Card SHALL show the purchase's category tag, category shape, store, amount, date and account as the last two digits only, such as ••42.
5. THE Review_Card's category tag SHALL show the category name with no arrow icon and SHALL NOT act as a button, until the Change category screen is built.
6. WHILE a next card exists, THE Review_Screen SHALL show it peeking out behind the current Review_Card.
7. THE System SHALL hide the tab bar on every screen in this spec.

### Requirement 3: Rate worth it or not worth it

**User Story:** As a reviewer, I want to swipe a card right or left, so that I can say whether it was worth it in one gesture.

#### Acceptance Criteria

1. WHEN a person releases the Review_Card after dragging it more than 80px to the right, THE System SHALL record the Rating Worth it for that purchase.
2. WHEN a person releases the Review_Card after dragging it more than 80px to the left, THE System SHALL record the Rating Not worth it for that purchase.
3. IF a person releases a drag that is 80px or less sideways and 90px or less downward, THEN THE System SHALL return the Review_Card to its place and record no Rating.
4. WHEN a Rating is recorded, THE Review_Card SHALL leave toward the chosen side and THE Review_Screen SHALL show the next card.
5. WHILE a person drags the Review_Card, THE Review_Card's category shape SHALL follow the drag.

### Requirement 4: Rate without swiping

**User Story:** As someone who can't swipe, I want buttons and arrow keys, so that I can do everything the gestures do.

#### Acceptance Criteria

1. THE Review_Screen SHALL show three buttons in this order, 12px apart: "Not worth it", "Leave out", "Worth it".
2. WHEN a person activates the "Worth it" button or presses the right arrow key, THE System SHALL record the Rating Worth it for the current purchase.
3. WHEN a person activates the "Not worth it" button or presses the left arrow key, THE System SHALL record the Rating Not worth it for the current purchase.
4. WHEN a person activates the "Leave out" button or presses the down arrow key, THE System SHALL record the Rating Left out for the current purchase.
5. THE Review_Screen SHALL make every button at least 44px tall and wide.
6. THE Review_Screen SHALL give every button a spoken label.
7. WHEN a Rating is recorded or undone, THE Review_Screen SHALL announce it in a polite live region, such as "Corner Espresso, worth it".
8. WHEN the current Review_Card changes, THE System SHALL move keyboard focus to the new current Review_Card.
9. WHEN the Review_Screen opens, THE System SHALL accept the right, left and down arrow keys straight away, without the person clicking or tabbing to the Review_Card first.
10. WHEN the Review_Screen opens, THE System SHALL move keyboard focus to the current Review_Card.

### Requirement 5: Leave a purchase out

**User Story:** As a reviewer, I want to say that one purchase doesn't count, so that I don't have to judge something that doesn't belong in the review.

#### Acceptance Criteria

1. WHILE a person drags the Review_Card downward within the first 70px, THE Review_Card SHALL turn grey and show a "Leave out" label.
2. WHEN a person releases a drag of more than 90px downward that is longer than its sideways distance, THE System SHALL record the Rating Left out for that purchase.
3. WHEN the Rating Left out is recorded, THE Review_Card SHALL slide down through the shredder mask and THE Review_Screen SHALL show the next card.
4. WHEN the Rating Left out is recorded, THE System SHALL apply it to that purchase only, and not to other purchases from the same store.
5. THE System SHALL NOT count a Left out purchase in the Worth_It_Rate, the Worth_It_Total, the count of five ratings, or any category bar.
6. THE System SHALL count a Left out purchase as gone through when deciding whether the review is complete.
7. WHERE Reduced_Motion is on, THE Review_Screen SHALL replace the Review_Card with the next card straight away.

### Requirement 6: Undo the last rating

**User Story:** As a reviewer, I want to undo my last rating, so that a slip doesn't count against me.

#### Acceptance Criteria

1. WHILE at least one Rating exists in the current review, THE Review_Screen SHALL show an "Undo last" action.
2. WHEN a person activates "Undo last", THE System SHALL remove the most recent Rating in the current review and show that purchase's Review_Card again as the current card.
3. WHEN a Rating is undone, THE Review_Screen SHALL update the tag, the progress steps and the card behind to match.
4. WHEN a person activates "Undo last" repeatedly, THE System SHALL remove Ratings one at a time, newest first, back to the first card of the current review.
5. WHEN no Rating exists in the current review, THE Review_Screen SHALL hide the "Undo last" action.

### Requirement 7: Keep ratings if someone leaves

**User Story:** As a reviewer, I want my ratings kept if I leave partway, so that I don't lose my judgments.

#### Acceptance Criteria

1. WHEN a Rating is recorded, THE System SHALL save it in the Rating_Store.
2. WHEN a review starts, THE System SHALL save the Review_Set's purchase IDs in the Rating_Store.
3. WHEN a person returns to an unfinished review, THE System SHALL show the saved Review_Set with the next unrated purchase as the current card, even if the purchase list has since changed.
4. WHEN a person returns to an unfinished review, THE Review_Screen SHALL show progress that counts the purchases already rated or left out.
5. WHEN a person closes the app partway through a review and opens it again, THE Review_Screen SHALL show the same purchase that was current when the app closed, with the same tag and progress.
6. WHEN a person closes the app partway through the First_Review and opens it again, THE System SHALL show the Review_Screen and not the Dashboard.
7. THE System SHALL keep the same purchase and its Rating together when the purchase's source ID changes, by using the stable `id` from `/api/purchases`.
8. THE System SHALL treat a Missing_Purchase as gone through everywhere: in deciding whether a review is complete, in the "N of M" tag, in the progress steps, in choosing the current card, and in the count of purchases reviewed on the Nice_Job_Screen.
9. THE System SHALL NOT show a Missing_Purchase as a Review_Card, and SHALL NOT count it in the Worth_It_Rate, the Worth_It_Total, the Gauge or any category row.
10. WHEN every purchase in a Review_Set is rated, left out or a Missing_Purchase, THE System SHALL treat that review as complete.

### Requirement 8: Finish the first review with a reward

**User Story:** As a reviewer, I want a warm reward when I finish, so that reviewing feels good.

#### Acceptance Criteria

1. WHEN the last purchase in the First_Review is rated or left out, THE System SHALL show the Nice_Job_Screen.
2. THE Nice_Job_Screen SHALL show the tag "M of M", where M is the size of the Review_Set.
3. WHEN at least one purchase was rated Worth it, THE Nice_Job_Screen SHALL show a badge with the count of Worth it purchases and the words "purchase worth it to you" for a count of 1, or "purchases worth it to you" for any other count.
4. WHEN at least one purchase was rated Worth it, THE Nice_Job_Screen SHALL show the heading "Nice job! $X went to things you value.", where $X is the Worth_It_Total rounded to the nearest whole dollar.
5. IF no purchase was rated Worth it, THEN THE Nice_Job_Screen SHALL show a badge with the count of purchases reviewed, in the form "5 purchases reviewed" or "1 purchase reviewed", and the heading "Nice job! You're getting clear on what's worth it to you."
6. IF every purchase in the First_Review was left out, THEN THE Nice_Job_Screen SHALL show the same badge and heading as criterion 5, with the count of purchases reviewed equal to the size of the Review_Set.
7. THE Nice_Job_Screen SHALL show the text "See the rest on your dashboard." and a primary button "See my dashboard".
8. WHEN a person activates "See my dashboard", THE System SHALL show the Dashboard.
9. WHEN a person activates Back on the Nice_Job_Screen, THE System SHALL show the last purchase of the review as the current card with its Rating removed, so that it can be rated again.
10. THE System SHALL show the Nice_Job_Screen once, after the First_Review only.
11. WHERE Reduced_Motion is on, THE Nice_Job_Screen SHALL show its finished picture without confetti motion.

### Requirement 9: Open the dashboard only after the first review

**User Story:** As a product owner, I want the dashboard to open only after people have judged purchases, so that it shows what was worth it to them.

#### Acceptance Criteria

1. THE System SHALL NOT show the Dashboard before the First_Review is complete, except as in criterion 4.
2. WHEN the First_Review is complete, THE System SHALL open the Dashboard even if fewer than five purchases were rated.
3. WHEN the First_Review is complete, THE System SHALL allow the Dashboard to open at any later time.
4. IF no Discretionary_Purchases exist when the First_Review would start, THEN THE System SHALL open the Dashboard without the Nice_Job_Screen and show the message "There's nothing to review yet."
5. WHILE the First_Review has not started and no Discretionary_Purchases exist, THE Dashboard SHALL NOT show the Gauge, a percentage, the Worth_It_Total card or category rows, and SHALL disable the review button.
6. WHEN Discretionary_Purchases exist and the First_Review has not started, THE System SHALL show the Review_Screen with the First_Review and not the Dashboard.

### Requirement 10: Show the worth-it rate

**User Story:** As a reviewer, I want one clear rate, so that I can see at a glance how much I'd spend again.

#### Acceptance Criteria

1. WHEN five or more Rated_Purchases exist, THE Dashboard SHALL show, from top to bottom: the Gauge, the "Purchase details" button, the review button, the Worth_It_Total card, and the "Share you'd repeat" category rows.
2. THE Worth_It_Rate SHALL be calculated by amount, with Left out purchases counted in neither the numerator nor the denominator.
3. WHEN five or more Rated_Purchases exist, THE Dashboard SHALL show the Gauge with the Worth_It_Rate and the legend "Worth it" and "Not worth it".
4. THE Gauge SHALL show one piece for each Rated_Purchase, sized by amount, with Worth it pieces first, then Not worth it pieces, and each group ordered largest first.
5. IF fewer than five Rated_Purchases exist, THEN THE Dashboard SHALL show the rated category shapes, the Worth_It_Total card and how many ratings are left, in place of the Gauge, and SHALL NOT show the "Purchase details" button.
6. IF fewer than five Rated_Purchases exist, THEN THE Dashboard SHALL NOT show a percentage.
7. WHEN at least one Rated_Purchase is rated Worth it, THE Dashboard SHALL show the Worth_It_Total rounded to the nearest whole dollar with the words "you'd happily spend again", and no other number in that card.
8. THE Dashboard SHALL exclude pending purchases and refunds from every figure.
9. IF at least one Rated_Purchase exists and none is rated Worth it, THEN THE Worth_It_Total card SHALL show "Nothing felt worth it this time, and that's useful to know." in place of the amount and "you'd happily spend again".

### Requirement 11: Show the share by category

**User Story:** As a reviewer, I want to see which categories I'd repeat, so that I can see where my money matches what I value.

#### Acceptance Criteria

1. THE Dashboard SHALL show one row for each category that has at least one Rated_Purchase, with the category shape, name, percentage and bar.
2. THE Dashboard SHALL calculate each row's percentage as the money rated Worth it in that category divided by the money rated in that category, rounded to a whole percent.
3. THE Dashboard SHALL fill each bar to its row's percentage.
4. WHEN the Dashboard opens, THE Gauge knob SHALL sweep to the Worth_It_Rate, then the Worth_It_Total SHALL fade in, then the bars SHALL grow.
5. WHERE Reduced_Motion is on, THE Dashboard SHALL show its finished state straight away.

### Requirement 12: Look at one purchase and change a rating

**User Story:** As a reviewer, I want to open a purchase and change my mind, so that the dashboard reflects what I really think.

#### Acceptance Criteria

1. THE Dashboard SHALL keep Purchase_Details closed until a person opens it.
2. WHEN a person slides, taps or uses the arrow keys on the Gauge, THE System SHALL select a Rated_Purchase and open Purchase_Details.
3. WHEN a person activates the "Purchase details" button, THE System SHALL open Purchase_Details and set `aria-expanded` to true on that button.
4. THE Purchase_Details SHALL show the store name, the amount with the Rating, previous and next buttons, and "Mark not worth it" or "Mark worth it".
5. WHEN a person activates the previous or next button, THE System SHALL select the neighboring piece in the Gauge's order from Requirement 10.4.
6. WHILE Purchase_Details is open, THE Gauge SHALL show the selected piece 46px thick and fade the other pieces.
7. WHEN a person activates "Mark not worth it" or "Mark worth it", THE System SHALL change that purchase's Rating and update the Worth_It_Rate, the Worth_It_Total, the Gauge and the category rows straight away.
8. WHEN a person activates the "Purchase details" button or presses Escape, THE System SHALL close Purchase_Details and set `aria-expanded` to false.
9. THE Gauge SHALL expose a slider role with a spoken value that includes the store, amount and Rating, such as "Field Study Coats, $248.00, not worth it".

### Requirement 13: Start or continue another review

**User Story:** As a reviewer, I want to review more purchases and pick up where I left off, so that I can keep building a picture of what's worth it to me.

#### Acceptance Criteria

1. WHILE no Unfinished_Later_Review exists and at least one unrated Discretionary_Purchase remains, THE Dashboard SHALL show a primary button "Review 5 more".
2. WHEN a person activates "Review 5 more", THE System SHALL start a Later_Review with the next 5 most recent Discretionary_Purchases that have no Rating, without choosing by category.
3. IF between one and four unrated Discretionary_Purchases remain, THEN THE System SHALL build the Review_Set from all that remain and show "N of M" with M equal to that number.
4. IF the First_Review is complete and no unrated Discretionary_Purchases remain, THEN THE Dashboard SHALL disable the review button and show the message "You're all caught up."
5. WHILE an Unfinished_Later_Review exists, THE Dashboard SHALL show the primary button "Continue review" in place of "Review 5 more".
6. WHEN a person activates "Continue review", THE System SHALL show the Review_Screen with the next unrated purchase of that review as the current card.
7. WHEN a person activates Back during a Later_Review, THE System SHALL show the Dashboard with every Rating recorded so far counted.
8. WHEN a Later_Review is complete, THE System SHALL show the Dashboard without the Nice_Job_Screen.

### Requirement 14: Keep the tone kind

**User Story:** As someone who finds looking back at spending dreadful, I want a kind tone, so that the app never makes me feel judged.

#### Acceptance Criteria

1. THE System SHALL show Not worth it in lavender and never in red.
2. THE System SHALL pair every use of color for a Rating with a label, an icon or a number.
3. THE System SHALL NOT use the words "wasted" or "bad" to describe a purchase.
4. THE System SHALL give text in every state a contrast ratio of at least 4.5 to 1.

### Requirement 15: Run the app from a fresh clone

**User Story:** As someone reviewing this project, I want one command that runs everything from a fresh clone, so that I can try the app without setup or keys.

#### Acceptance Criteria

1. WHEN a person runs `npm start` in a fresh clone with Node installed, THE System SHALL install dependencies if they are missing, build the screens, and start the Server.
2. THE Server SHALL serve the built screens and `/api/purchases` from one address, on the port in the `PORT` environment variable, or 3000 when it is not set.
3. WHEN `DATA_SOURCE` is not set or is `sample`, THE Server SHALL read purchases from Sample_Data without any API keys.
4. IF `DATA_SOURCE` is set to a value that has no data source yet, THEN THE Server SHALL refuse to start and print a message naming the value and the supported ones, with no secret in it.
5. THE System SHALL provide `npm run dev` for local work, with the screens reloading on change and `/api` calls reaching the Server.
6. THE System SHALL provide `npm test`, which runs every automated test.

### Requirement 16: Serve purchases through the masking gate

**User Story:** As someone trusting the app with my spending, I want only the details the screens need to reach the browser, so that my personal information stays private.

#### Acceptance Criteria

1. WHEN the screens request `/api/purchases`, THE Server SHALL respond with JSON of the form `{ "purchases": [...] }`, where every purchase has passed through the Masking_Gate.
2. THE Masking_Gate SHALL output only the Approved_Fields, and SHALL drop every other field, including fields it has never seen.
3. THE Masking_Gate SHALL output `account` as "••" followed by the last two digits of the account number, and no other digits of it.
4. THE Masking_Gate SHALL set `isRefund` to true exactly when `amount` is negative, `needsCategory` to true exactly when there is no category, and `pending` to true exactly when the purchase is pending.
5. THE Masking_Gate SHALL keep each purchase's `id` the same between requests, and SHALL NOT use a Plaid transaction ID as `id`.
6. IF a source purchase is missing a required value or has one of the wrong type, THEN THE Masking_Gate SHALL leave that purchase out rather than send a partial one.
7. THE System SHALL include a test that feeds the Masking_Gate messy Plaid-shaped data, including account IDs, full account numbers, locations, raw Plaid categories, tokens and unknown fields, and checks that only the Approved_Fields come out.
8. THE Server SHALL NOT write purchase details or secrets to its logs.

### Requirement 17: Load purchases, and recover when loading fails

**User Story:** As a reviewer, I want to know when purchases are loading and to try again if they fail, so that a hiccup never leaves me stuck or worried.

#### Acceptance Criteria

1. WHILE `/api/purchases` has not responded, THE System SHALL show a loading state with the words "Getting your purchases", and SHALL NOT show a Review_Card, the Nice_Job_Screen or Dashboard figures.
2. IF `/api/purchases` fails, times out after 10 seconds, or returns data that is not in the expected shape, THEN THE System SHALL show "We couldn't load your purchases. Your ratings are safe." and a primary button "Try again".
3. WHEN a person activates "Try again", THE System SHALL request `/api/purchases` again and show the loading state.
4. WHEN loading fails, THE System SHALL keep every saved Rating and Review_Set in the Rating_Store unchanged.
5. THE System SHALL announce the loading and failure states to screen readers.

### Requirement 18: Fit any phone, and center on a computer

**User Story:** As someone using the app on my phone, or reviewing it on a computer, I want the layout to fit my screen, so that it always looks as designed.

#### Acceptance Criteria

1. WHILE the viewport is from 320px to 430px wide, THE System SHALL fill the width with 20px side margins and no sideways scrolling.
2. WHILE the viewport is wider than 430px, THE System SHALL show the phone layout as a column 430px wide, centered on the page.
3. THE System SHALL keep every tap target at least 44px at every supported width.

