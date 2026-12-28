# Requirements Document

## Introduction

Reviews covers the First review and every Later review. It is one spec because the two share the same card, the same rating buttons and the same rating code. It covers screens 4.1 to 4.6 and 6.1 to 6.6. In the First review, people see their purchases being sorted (4.1), learn how many came in (4.2), rate up to five of them one at a time (4.3 to 4.5), and get a short reward (4.6). In a Later review, they rate as many purchases as they like, from this month and from past months (6.1 to 6.3), stop whenever they tap Done, and see a three-step ending (6.4 to 6.6).

Most of this exists in code, and the owner has used it. The reducer, `progress`, saving, drag classification and the last-week count stay. This spec states the whole behavior so it can be checked. The design and tasks plan only what is different: how purchases are chosen, what Back does, a rebuilt rating screen on the shared parts, rebuilt endings, and the renamed screens 4.1 and 4.2 (old 08 and 09).

Sessions, the Masking_Gate, stable purchase ids and where the app opens are settled in `.kiro/specs/foundations/requirements.md`. Shared look, buttons, motion rules and the shared parts are in `.kiro/specs/00-design-system/requirements.md`. Plaid's window, the import checks and the problem screens 3.4 and 3.5 are in `.kiro/specs/03-connect-with-plaid/requirements.md`. This spec points to them and does not repeat them.

This spec picks up rows 7 (the Later reviews part), 11 (the Reviews part), 12, 15, 16 and 25 (the review and ending part) of `.kiro/specs/handoffs.md`. Rows 21 and 24 are already superseded by the design system.

Rules carried from earlier specs are marked "Carried from". From `.kiro/specs-archive/review-and-dashboard/requirements.md`: Requirements 3, 5, 7, 14 and 17 are kept, 2 and 4 are kept with the new look, and 1, 6, 8 and 13 are changed. Requirement 11 of `.kiro/specs-archive/getting-started/requirements.md` (importing) is reused for 4.1 and 4.2. Where an old requirement and a new design disagree, the design wins.

The four items that were first suggested are now confirmed by the owner. They are listed at the end.

Not in this spec: the dashboard (5.1 to 5.5), which gets its own spec next, changing a category, the screens 3.x, and "All transactions". The one dashboard change here is small and temporary: its review button opens a Later review with no limit (Requirement 11).

## Glossary

- **System**: The Worth It app, including its screens and the Server.
- **Server**: As defined in Foundations.
- **Masking_Gate**: As defined in Foundations.
- **Setup_Record**: As defined in Foundations.
- **Pause_Choice**: As defined in Connect with Plaid. It is the `motionPaused` field of the Setup_Record.
- **Intro_Screen**: The one screen that shows 4.1 and then 4.2 in place, without a change of screen.
- **Review_Screen**: The screen that shows 4.3 (First review) or 6.1 (Later review).
- **Ending_Screen**: The screen that plays 4.6 (First review) or 6.4, 6.5 and 6.6 (Later review).
- **Dashboard**: Screen 5.1. Its own spec comes next.
- **Purchase**: One item from `/api/purchases`, with only the approved fields from Foundations.
- **Eligible_Purchase**: A Purchase that is not pending, is not a refund, has a category in the person's picked spending types, and has no Rating yet.
- **Rating**: One of Worth it, Not worth it or Left out. A Left out purchase counts as reviewed but is in no total and never comes back.
- **Ratings**: The Ratings of every purchase, kept by purchase `id`.
- **Review**: One saved set of purchase ids, in order, with its kind (first or later), the place the person has reached, and the ids rated in it, oldest first.
- **First_Review**: The Review a person goes through once, with at most five purchases. It ends with 4.6.
- **Later_Review**: A Review that holds every Eligible_Purchase at the moment it starts. It ends with 6.4, 6.5 and 6.6, or goes straight to the Dashboard.
- **Session_Total**: The number of purchases in a Later_Review when it started.
- **Reviewed_Here**: The purchases rated in this Review, and no others. A Rating made before the Review began, or changed on the Dashboard, is not Reviewed_Here.
- **Ending_Summary**: The three numbers an ending shows, worked out from Reviewed_Here: how many were reviewed, how many were worth it, and the dollars of the worth-it ones in whole cents.
- **Missing_Purchase**: A purchase id saved in a Review that is not in the latest purchase list.
- **Rating_Store**: The browser storage that keeps Ratings and the Review. The Server stores none of it.
- **Swipe_Hint**: The card sway and button grow on the first card of the First_Review.
- **Ring_Target**: The element on the Dashboard that marks the middle of its graph, so an ending can find it.
- **Review_Card**: The shared `ReviewCardView` part, with the swipe labels and drag handling added by the Review_Screen.
- **Rating_Buttons**: The shared `RatingButtons` part (the two 92px tiles) and the shared Leave out pill.
- **Menu_Row**: The shared 56px `MenuRow` part, with the shared `ProgressBar` part inside it.
- **White_Badge**: The shared `WhiteBadge` part.
- **Today**: The `today` date (`YYYY-MM-DD`) that `/api/purchases` sends with the purchases. For a bank it is the person's own date. For sample data it is the sample file's fixed date.
- **Last_Week_Count**: As defined in Connect with Plaid: purchases dated in the seven days ending on Today that are not refunds and not pending.
- **Reduced_Motion**: The person's operating system setting to reduce motion.
- **Source**: As defined in Foundations: Sample or Bank.

## Requirements

### Requirement 1: Show 4.1 while purchases are sorted

**User Story:** As someone waiting for my purchases, I want a calm, clear wait, so that it feels short.

#### Acceptance Criteria

1. WHEN the import starts for either Source, THE Intro_Screen SHALL show 4.1 with the words "Categorizing your spending", centered, near the bottom of the picture, in `ink`, and no other visible text.
2. WHILE 4.1 is showing, THE Intro_Screen SHALL NOT show a visible progress bar or step text.
3. WHILE 4.1 is showing, THE Intro_Screen SHALL keep a hidden `progressbar` that speaks "Connecting your bank", then "Getting your purchases", then "Sorting them into types" as the import moves through them.
4. WHEN the import starts for either Source, THE System SHALL keep 4.1 showing for at least 2.5 seconds, even when the purchases are ready sooner.
5. WHILE the import has not finished, THE System SHALL check the Server for purchases every 3 seconds.
6. WHILE 4.1 is showing and the picture can move, THE Intro_Screen SHALL show a pause and play button of at least 44px in the Menu_Row, and no other button.
7. WHEN a person pauses, THE Intro_Screen SHALL stop only the picture and SHALL let the import carry on.
8. THE Intro_Screen SHALL draw 4.1 as `picture-full` on `light-purple`, with the White_Badge at 224px scaled 1.22 holding an open `ink` lock with a white keyhole and no lime, in the same place and size as the count badge on 4.2.
9. WHILE 4.1 is showing, THE Intro_Screen SHALL spin the badge in once (`badge-spin-in`), drop a white purchase card into the lock every 0.9 seconds (`sort-card-in`), swell the lock as each card lands (`sort-lock-swell`), pop six category shapes out from behind the badge 0.4 seconds apart (`sort-shape-out`), and then circle them around it upright, one turn in 44 seconds (`sort-orbit`).
10. WHERE Reduced_Motion is on, THE Intro_Screen SHALL show the badge, the lock and all six shapes still, with no cards and no pause button.
11. IF the bank is slow or nothing came in from this week, THEN THE System SHALL show 3.4 or 3.5 as Connect with Plaid defines.
12. THE System SHALL name the Intro_Screen's two phases `4.1` and `4.2` in code, in place of `08` and `09`.

*Carried from: getting-started R11.1 to R11.4, R11.8, R11.9. Changed: the tag, the three visible steps and the 1.5 second sample hold are replaced by this design. Handoff row 25 (the 4.1 part).*

### Requirement 2: Turn 4.1 into 4.2 in place

**User Story:** As someone whose purchases have arrived, I want one fact and a clear next step, so that I know what the review will be.

#### Acceptance Criteria

1. WHEN the purchases are ready and 4.1 has been showing for its minimum time, THE Intro_Screen SHALL show 4.2 in place, with the White_Badge staying mounted and at the same size.
2. WHEN 4.2 begins, THE Intro_Screen SHALL stop the cards, close the lock with a click and shrink it away (`sort-shackle-shut`, `sort-lock-done`), land the number on the badge after 0.85 seconds (`count-land`) with three small sparkles (`badge-sparkle`), and then rise in the words and the button (`rise-in`).
3. THE Intro_Screen SHALL show the number on the badge as "N purchases last week", in `ink` on white, as the screen's heading, and "1 purchase last week" for one.
4. THE Intro_Screen SHALL set N to the Last_Week_Count, which leaves out refunds and pending purchases.
5. THE Intro_Screen SHALL NOT say that the person chose these purchases.
6. WHEN the First_Review set holds two to five purchases, THE Intro_Screen SHALL show "Ready for your first review?" and "See five purchases, one at a time, and decide if you'd buy them again." with the number worded to match the set ("two", "three", "four" or "five").
7. WHEN the First_Review set holds one purchase, THE Intro_Screen SHALL show "Ready for your first review?" and "See one purchase, and decide if you'd buy it again."
8. IF the First_Review set is empty, THEN THE Intro_Screen SHALL show "Nothing to review yet" and "New purchases will show up on your dashboard.", and the primary button "See my dashboard".
9. WHEN a person activates "Start my review", THE System SHALL pick the First_Review set, save it, and show 4.3.
10. WHEN a person activates "See my dashboard" on 4.2, THE System SHALL show the Dashboard.
11. WHILE the picture on 4.2 can move, THE Intro_Screen SHALL keep the pause and play button, and SHALL carry the Pause_Choice from 4.1.
12. WHEN 4.2 appears, THE Intro_Screen SHALL announce its heading in a polite live region, and SHALL NOT move keyboard focus off the page unexpectedly.
13. WHERE Reduced_Motion is on, THE Intro_Screen SHALL show the finished 4.2 picture straight away, with no pause button.
14. THE System SHALL save in the Setup_Record that setup is finished when the purchases are ready.
15. THE System SHALL count "last week" from Today, the `today` that `/api/purchases` returns, and SHALL NOT read the browser's own clock for it.

*Carried from: getting-started R11.5 to R11.7, R11.10, R11.11. Foundations R9.2.5 for where the app opens. Handoff row 15.*

### Requirement 3: Choose the purchases for the First review

**User Story:** As a first-time reviewer, I want a varied handful of my recent purchases, so that the review feels about real choices and not the same thing five times.

#### Acceptance Criteria

1. THE System SHALL choose First_Review purchases from the Eligible_Purchases in the whole purchase list, not only from last week.
2. THE System SHALL order Eligible_Purchases newest first, and SHALL keep purchases with the same date in their list order.
3. THE System SHALL choose at most five purchases, taking each Eligible_Purchase in that order and skipping one when its store is already chosen, when two from its category are already chosen, or when it is in Subscriptions and any other Eligible_Purchase could still be chosen.
4. IF the rules in criterion 3 give fewer than five purchases, THEN THE System SHALL relax them in reverse order: first allow Subscriptions, then allow more than two from a category, then allow a store that is already chosen, stopping as soon as there are five.
5. IF fewer than five Eligible_Purchases exist, THEN THE System SHALL choose all of them.
6. THE System SHALL treat two stores as the same when their names are equal ignoring capital letters and spaces around them.
7. THE System SHALL keep the chosen purchases in newest-first order.
8. THE System SHALL NOT choose a pending purchase, a refund, an uncategorized purchase, a purchase outside the picked spending types, or a purchase that already has a Rating.
9. WHEN the First_Review is chosen, THE System SHALL save its purchase ids in the Rating_Store.

*Changes archived review-and-dashboard R1 (one per category). The "one per store, at most two per category" rule is from screen 4.3. Handoff row 12.*

### Requirement 4: Set out the rating screen

**User Story:** As a reviewer, I want one purchase on screen with clear buttons, so that each judgment is quick.

#### Acceptance Criteria

1. THE Review_Screen SHALL set out, from the top: the Menu_Row (56px), the heading "Would you buy it again?", one supporting line, the Review_Card, the two Rating_Buttons tiles, and the Leave out pill, using only the shared parts.
2. WHEN the Review is the First_Review, THE Menu_Row SHALL show Back on the left, then a `ProgressBar` with one step for each purchase in the Review and the words "N of M", and nothing on the right.
3. WHEN the Review is the First_Review, THE Review_Screen SHALL show the supporting line "Swipe the card, or use the buttons", and SHALL NOT show a tag above the heading.
4. THE ProgressBar SHALL show finished steps full, the current step half full, and later steps empty, and SHALL speak "Purchase N of M".
5. WHEN a Rating is recorded or taken back, THE ProgressBar SHALL grow or shrink over 0.35 seconds.
6. THE Review_Card SHALL show the category tag at the top left, the category shape at the top right, and the store, the amount with cents, and the date at the bottom left, with the account only as "Card ••42" style (last two digits).
7. THE Review_Card's category tag SHALL be a label and SHALL NOT act as a button.
8. THE Review_Screen SHALL NOT show a Skip button.
9. THE Rating_Buttons SHALL show "Not worth it" on the left and "Worth it" on the right, 92px tall and 12px apart, and the Leave out pill 44px tall and centered below them.
10. THE Review_Screen SHALL leave 16px between the heading words and the Review_Card, and 40px under the Leave out pill, and the Review_Card SHALL fill the space left.
11. WHILE a next card exists, THE Review_Screen SHALL show it peeking out under the current card by about 8px.
12. WHEN a new card appears, THE Review_Card SHALL pop its shape in and swell it twice (`shape-pop-in`, `shape-breathe`), and then stop.
13. WHERE Reduced_Motion is on, THE Review_Screen SHALL show the shape still and the ProgressBar jumping to its new width.
14. THE Review_Screen SHALL build 6.1 from the same parts as 4.3, and SHALL differ only as Requirements 8, 11 and 12 say.

*Carried from: review-and-dashboard R2.3 to R2.6. Changed: R2.1 and R2.2 (the "N of M" tag and the steps below the heading) and R2.7 (the tab bar, which no longer exists). Handoff row 25 (the review screen part). Design-system R5.4 says the current step is full. Screen 4.3 and its page say half. The design wins.*

### Requirement 5: Rate by swipe, button or key

**User Story:** As a reviewer, I want to say whether I'd buy it again with a swipe, a tap or a key, so that I can use whichever suits me.

#### Acceptance Criteria

1. WHEN a person releases the Review_Card after dragging it more than 80px to the right, THE System SHALL record the Rating Worth it for that purchase.
2. WHEN a person releases the Review_Card after dragging it more than 80px to the left, THE System SHALL record the Rating Not worth it for that purchase.
3. WHEN a person releases the Review_Card after dragging it more than 90px down and farther down than sideways, THE System SHALL record the Rating Left out for that purchase.
4. IF a person releases a drag that is not past those limits, THEN THE System SHALL spring the Review_Card back and record no Rating.
5. WHEN a person activates the "Worth it" tile or presses the right arrow key, THE System SHALL record the Rating Worth it.
6. WHEN a person activates the "Not worth it" tile or presses the left arrow key, THE System SHALL record the Rating Not worth it.
7. WHEN a person activates the Leave out pill or presses the down arrow key, THE System SHALL record the Rating Left out.
8. WHILE a person drags the Review_Card, THE category shape SHALL follow the finger as `shapeTransform` in `design-reference/helpers.js` says, and the matching "Worth it" or "Not worth it" label SHALL fade in on the card.
9. WHILE a Review_Card is dragged toward a tile, THE tile SHALL grow in step with the drag, from nothing up to 6% at the distance that records a rating, and its corner shape SHALL turn up to 24 degrees and grow up to 14% in the same way, and THE tile SHALL shrink back as the drag eases off.
10. WHEN a Rating is recorded, THE Review_Card SHALL leave toward its choice over `time-rate-exit` (0.55s) with `ease-rate-exit` (`cubic-bezier(0.5, 0, 0.7, 1)`, which starts gently so the card moves for the whole time; `ease-exit` stays for the spring back), staying solid for the first half and then fading, with its swipe label showing until the card is gone, and THE Review_Screen SHALL show the next card. THE fallback timer that removes the leaving card SHALL be longer than `time-rate-exit`.
11. WHERE Reduced_Motion is on, THE Review_Screen SHALL replace the Review_Card with the next card straight away and change only the color of a tile.
12. WHEN the Review_Screen opens, THE System SHALL accept the right, left and down arrow keys straight away, and SHALL move keyboard focus to the current card.
13. WHEN the current card changes, THE System SHALL move keyboard focus to the new current card.
14. WHILE keyboard focus is on a button or link outside the card area, or in a text field or open dialog, THE System SHALL NOT act on a rating key.
15. THE Review_Screen SHALL make every button at least 44px tall and wide, and SHALL give every button a spoken label.
16. WHEN a Rating is recorded or taken back, THE Review_Screen SHALL announce it in a polite live region, such as "Corner Espresso, worth it".
17. THE System SHALL record the same Rating whether it came from a swipe, a button or a key.

*Carried from: review-and-dashboard R3 and R4 (thresholds, buttons, keys, focus, live region), with the buttons changed to the two tiles and the pill. Handoff row 16. Keys follow design-system R9.*

### Requirement 6: Leave one out

**User Story:** As a reviewer, I want to say one purchase doesn't count, so that I don't judge something that doesn't belong.

#### Acceptance Criteria

1. WHILE a person drags the Review_Card down within the first 70px, THE Review_Card SHALL turn grey, cut open near its bottom edge, and show a "Leave out" label.
2. WHEN the Rating Left out is recorded, THE Review_Card SHALL slide down through the cuts over `time-shred`, and 14 paper clippings SHALL pop up from the bottom and fall over `time-clippings` without blocking the next card.
3. THE leave out motion SHALL animate only transform and opacity, with no mask, filter or blur.
4. WHEN the Rating Left out is recorded, THE System SHALL apply it to that purchase only, and not to other purchases from the same store.
5. THE System SHALL count a Left out purchase as reviewed, and SHALL NOT count it as worth it or in any total.
6. THE System SHALL NOT show a Left out purchase in a later review.
7. WHERE Reduced_Motion is on, THE Review_Screen SHALL replace the Review_Card with the next card straight away and show no clippings.

*Carried from: review-and-dashboard R5. Changed: 22 clippings become 14, and the cuts are drawn as in 4.5.*

### Requirement 7: Teach the swipe once

**User Story:** As a first-time reviewer, I want to see how the swipe works without a practice screen, so that I learn by doing.

#### Acceptance Criteria

1. WHEN the first card of the First_Review shows, no Rating exists in that Review and the Swipe_Hint has not been played, THE Review_Screen SHALL sway the real card right with the "Worth it" label showing, then left with "Not worth it", once, over 4.2 seconds after 0.5 seconds, and grow the matching tile by 5%.
2. WHEN a person touches the card, a button or a key, THE Review_Screen SHALL stop the Swipe_Hint at once.
3. THE Review_Screen SHALL NOT play the Swipe_Hint again after it has finished or been stopped.
4. THE Review_Screen SHALL NOT play the Swipe_Hint or any sway in a Later_Review.
5. WHERE Reduced_Motion is on, THE Review_Screen SHALL keep the card still.
6. THE System SHALL keep whether the Swipe_Hint was played in the Rating_Store.

### Requirement 8: Go back, and say Done

**User Story:** As a reviewer, I want to take back my last answer and to stop when I like, so that a slip doesn't count and I never feel trapped.

#### Acceptance Criteria

1. WHEN a person activates Back and at least one Rating exists in the current Review, THE System SHALL take back the most recent Rating in that Review and show that purchase again as the current card.
2. WHEN a person activates Back repeatedly, THE System SHALL take back Ratings one at a time, newest first, back to the first card of the Review.
3. WHEN a Rating is taken back, THE Review_Screen SHALL update the progress, the position and the card behind to match.
4. WHEN a person activates Back on the first card of the First_Review, THE System SHALL discard that Review and show 4.2, so that "Start my review" picks again.
5. WHEN a person activates Back on the first card of a Later_Review, THE System SHALL discard that Review and show the Dashboard.
6. THE Review_Screen SHALL NOT show an Undo button.
7. THE Review_Screen SHALL give Back a spoken label that says where it goes, such as "Back to last week", "Back to last purchase" or "Back to dashboard".
8. WHILE the Review is a Later_Review, THE Menu_Row SHALL show a "Done" pill on the right, at least 44px tall.
9. WHEN a person activates "Done" and at least one purchase was rated in this Later_Review, THE System SHALL close the Review and show 6.4.
10. WHEN a person activates "Done" and nothing was rated in this Later_Review, THE System SHALL discard it and show the Dashboard.
11. WHILE an Ending_Screen is showing, THE System SHALL NOT offer Back.
12. WHEN Back or Done changes the screen, THE System SHALL move keyboard focus to the new screen's heading.

*Changes review-and-dashboard R6 (Undo last) and R13.7 (Back showed the Dashboard and kept the review open). The last rating can be undone with Back, as the steering file says.*

### Requirement 9: Keep ratings and the place

**User Story:** As a reviewer, I want my ratings and my place kept if I leave, so that I never lose a judgment.

#### Acceptance Criteria

1. WHEN a Rating is recorded or taken back, THE System SHALL save the change in the Rating_Store.
2. WHEN a Review starts, THE System SHALL save its purchase ids in the Rating_Store.
3. WHEN a person returns to an unfinished Review, THE System SHALL show the saved purchases with the next unrated one as the current card, even if the purchase list has since changed.
4. WHEN a person closes the app during the First_Review and opens it again, THE System SHALL show the same purchase, as Foundations Requirement 9 says.
5. WHEN a person closes the app during a Later_Review and opens it again, THE System SHALL show the same purchase, with the same month, position and progress.
6. WHEN a person closes the app while an Ending_Screen is showing and opens it again, THE System SHALL show the Dashboard and SHALL NOT play the ending again.
7. THE System SHALL keep each Rating with its purchase by the stable `id`, as Foundations Requirement 6 says.
8. THE System SHALL treat a Missing_Purchase as gone through, so it counts toward finishing a Review, the position, the progress, and choosing the current card.
9. THE System SHALL NOT show a Missing_Purchase as a Review_Card, and SHALL NOT count it in an Ending_Summary.
10. WHEN every purchase in a Review is rated, left out or a Missing_Purchase, THE System SHALL treat that Review as finished.
11. IF the Rating_Store cannot be read or written, THEN THE System SHALL carry on from memory and SHALL NOT show an error.
12. IF the Rating_Store holds a state saved by an earlier version, with a nice job still pending or a Later_Review paused, THEN THE System SHALL keep every Rating, treat a pending nice job as a finished First_Review, drop a paused Later_Review, and open the Dashboard.
13. THE System SHALL mark the First_Review as finished when its last purchase is rated, and not when the person leaves the ending.

*Carried from: review-and-dashboard R7.1 to R7.4, R7.7 to R7.10. Changed: R7.5 and R7.6 move to Foundations R9 and criteria 4 to 6, and the ending no longer waits for a tap before the First_Review counts as done.*

### Requirement 10: End the First review (4.6)

**User Story:** As a reviewer, I want a warm reward when I finish my first review, so that it feels good to have done it.

#### Acceptance Criteria

1. WHEN the last purchase of the First_Review is rated or left out, THE System SHALL show the Ending_Screen with 4.6 over the Dashboard.
2. THE Ending_Screen SHALL show "Nice job!" above a White_Badge that says "3 of 5 were worth it", with "1 of 5 was worth it" for one, where the second number is the number Reviewed_Here.
3. IF nothing in the First_Review was worth it, THEN THE Ending_Screen SHALL make the badge say "5 purchases reviewed", or "1 purchase reviewed" for one.
4. THE Ending_Screen SHALL count a Left out purchase as reviewed and not as worth it.
5. THE Ending_Screen SHALL show the shapes of the worth-it categories around the badge, `picture-full` on `light-purple`, with confetti that bursts once.
6. THE Ending_Screen SHALL show no other text and no main button, and only a "Skip" button at the top right.
7. WHEN the Ending_Screen opens, THE System SHALL open `light-purple` as a circle from the middle over 0.7 seconds (`finish-open`), spin the badge in, burst the confetti at 0.55 seconds, and rise in the heading and the number.
8. WHEN `time-finish` has passed, THE System SHALL close the circle into the middle of the Ring_Target (`finish-close`) and show the Dashboard.
9. WHEN a person activates "Skip", THE System SHALL show the Dashboard straight away.
10. THE System SHALL show the Ending_Screen once, after the First_Review only.
11. WHERE Reduced_Motion is on, THE System SHALL skip the Ending_Screen, show the Dashboard, and announce "Nice job. 3 of 5 were worth it. This is your dashboard." or, when nothing was worth it, "Nice job. 5 purchases reviewed. This is your dashboard."
12. WHEN the Ending_Screen ends or is skipped, THE System SHALL move keyboard focus to the Dashboard's heading.
13. WHEN the Ending_Screen shows, THE System SHALL announce its words in a polite live region, whether or not Reduced_Motion is on, and SHALL hide the drawn picture from screen readers.

*Changes review-and-dashboard R8. The heading with dollars, the "See my dashboard" button, the Back button and the "M of M" tag are gone.*

### Requirement 11: Start a Later review with no limit

**User Story:** As someone who wants to keep going, I want to rate as many purchases as I like, so that the picture of what's worth it keeps filling in.

#### Acceptance Criteria

1. WHEN a person activates the Dashboard's review button and at least one Eligible_Purchase exists, THE System SHALL start a Later_Review holding every Eligible_Purchase, newest first, with no limit on its size.
2. THE System SHALL NOT apply the store, category or Subscriptions rules of Requirement 3 to a Later_Review.
3. THE System SHALL keep Eligible_Purchases with the same date in their list order.
4. THE System SHALL include purchases from past months, as far back as the purchase list reaches.
5. THE System SHALL NOT add a purchase that arrives after the Later_Review starts to that Review.
6. WHEN a Later_Review starts, THE System SHALL save its purchase ids and set the Session_Total to their number.
7. IF no Eligible_Purchase exists, THEN THE System SHALL keep the Dashboard's review button disabled with the words "You're all caught up." and SHALL NOT start a Review.
8. UNTIL the Dashboard spec replaces it, THE Dashboard's review button SHALL read "Keep rating".
9. THE System SHALL NOT offer "Continue review" or "Review 5 more", because Back and Done never leave a Review open.

*Changes review-and-dashboard R13 (sets of five, "Review 5 more", "Continue review"). Handoff row 7 (the Later reviews part; the Foundations data part is the sample file reaching back to September).*

### Requirement 12: Show progress and the month in a Later review (6.1, 6.3)

**User Story:** As a reviewer with many purchases, I want to see where I am without being counted down to, so that I can go at my own pace.

#### Acceptance Criteria

1. THE Menu_Row SHALL show, in a Later_Review, Back on the left, one continuous `ProgressBar`, and the "Done" pill on the right, and SHALL NOT show steps, a tag or a graph.
2. THE ProgressBar SHALL fill to the number reviewed plus half a purchase, divided by the Session_Total, and SHALL speak "N of M reviewed".
3. THE Review_Screen SHALL show, under the heading, a line such as "December · 1 of 17", where December is the month of the current purchase's date, 1 is its position, and 17 is the Session_Total.
4. WHEN the next purchase is from an earlier month, THE Review_Screen SHALL change only the month in that line, with no break and no extra screen.
5. THE System SHALL read the month from the calendar date as written, so a time zone cannot move a purchase into another month.
6. WHERE Reduced_Motion is on, THE ProgressBar SHALL jump to its new width.

*Handoff row 7. The month alone is enough because the purchase list reaches back three or four months, never a year.*

### Requirement 13: End a Later review (6.4, 6.5, 6.6)

**User Story:** As a reviewer who has stopped, I want a short, warm summary of this session, so that I see what I did.

#### Acceptance Criteria

1. WHEN the last purchase of a Later_Review is rated, or a person activates "Done" after rating at least one, THE System SHALL play 6.4, 6.5, 6.6 and then the Dashboard as one sequence, with no tap needed.
2. THE Ending_Screen SHALL make 6.4 show only a White_Badge that says "10 purchases reviewed", or "1 purchase reviewed", with no "Nice job!" heading, for `time-finish-count`.
3. THE Ending_Screen SHALL circle five category shapes around the badge through all three steps, evenly spaced, 160px from its middle, one turn in 16 seconds (`ring-turn`), with each icon upright (`counter-turn`), and SHALL NOT restart the turn between steps.
4. WHEN at least one purchase Reviewed_Here was rated Worth it, THE Ending_Screen SHALL follow 6.4 with 6.5, which shows "Nice job!" and a badge that says "6 were worth it", or "1 was worth it", for `time-finish-worth`.
5. WHEN 6.5 has ended, THE Ending_Screen SHALL show 6.6, with "Nice job!" still in place and a badge that says the dollars, such as "$278.39", and below it "was well spent", for `time-finish-stats`.
6. THE Ending_Screen SHALL show the dollars as the sum of the Worth it purchases Reviewed_Here, always with cents, at 60px, dropping to 52px and then 46px for longer amounts so that it fits the badge.
7. IF nothing Reviewed_Here was rated Worth it, THEN THE System SHALL show the Dashboard straight after 6.4 and SHALL skip 6.5 and 6.6.
8. WHEN the sequence moves from one step to the next, THE Ending_Screen SHALL shrink the old words away over 0.2 seconds (`finish-count-out`), land the new number (`finish-count-in`), and rise in its words, with the badge keeping its place and swelling a little.
9. THE Ending_Screen SHALL work out every number from Reviewed_Here, and SHALL NOT count a Rating made before the session or a Rating changed on the Dashboard.
10. THE Ending_Screen SHALL leave pending purchases and refunds out of every number.
11. THE Ending_Screen SHALL count a Left out purchase as reviewed and not as worth it, and SHALL NOT add its amount.
12. THE Ending_Screen SHALL show a "Skip" button at the top right on all three steps, and WHEN a person activates it, THE System SHALL go straight to the move into the Dashboard.
13. WHEN the Later_Review has no purchases left to rate, THE System SHALL play the same ending.
14. WHERE Reduced_Motion is on, THE System SHALL skip 6.4, 6.5 and 6.6, show the Dashboard, and announce "10 purchases reviewed. 6 were worth it. $278.39 was well spent. This is your dashboard.", leaving out the parts that do not apply.
15. WHEN the Ending_Screen ends or is skipped, THE System SHALL move keyboard focus to the Dashboard's heading.
16. WHEN each step of the ending shows, THE System SHALL announce that step's words in a polite live region, whether or not Reduced_Motion is on, and SHALL hide the drawn picture from screen readers.

*Changes review-and-dashboard R8 for later reviews, which had no ending. Handoff row 11 (the Reviews part).*

### Requirement 14: Land the endings on the middle of the graph

**User Story:** As someone watching the ending, I want the badge to glide into the graph, so that the dashboard feels like the next step.

#### Acceptance Criteria

1. THE Dashboard SHALL mark the middle of its graph with `data-ending-target`.
2. THE System SHALL keep the Dashboard mounted and already updated under every Ending_Screen, so the new rate and graph are there when the ending moves away.
3. WHEN an ending starts to move into the Dashboard, THE System SHALL measure the middle of the Ring_Target at that moment, and use the distance for `--by` on 6.6 and for the end of `finish-close` on 4.6.
4. WHILE a card above the graph moves it, such as the 3.7 card, THE System SHALL use the measured middle and not a fixed one.
5. IF the Ring_Target is not found, THEN THE System SHALL use a point 34% of the screen height from the top.
6. WHEN a Later_Review ending moves into the Dashboard, THE System SHALL shrink the shapes away over 0.35 seconds, fade the confetti and Skip over 0.3 seconds, lift "Nice job!" away over 0.3 seconds, fade the background over 0.6 seconds after 0.32 seconds, and glide the badge to the middle and fade it over 0.85 seconds after 0.15 seconds.
7. THE System SHALL animate only transform and opacity, apart from the one `clip-path` circle that opens and closes 4.6.
8. WHILE an Ending_Screen is showing, THE System SHALL make the Dashboard under it inert, so that no one can tab to it, tap it or reach it with a screen reader, and SHALL make it live again when the ending ends.
9. WHEN an ending starts, THE System SHALL scroll the Dashboard to the top before the ending draws, so that the Ring_Target is where the ending measures it.

*From 6.6 in `screens.md`. The Dashboard spec moves `data-ending-target` onto the new ring and keeps this contract.*

### Requirement 15: Keep the tone kind

**User Story:** As someone who finds looking back at spending dreadful, I want a kind tone, so that the app never makes me feel judged.

#### Acceptance Criteria

1. THE System SHALL show Not worth it in lavender, and never in red.
2. THE System SHALL pair every use of color for a Rating with a label, an icon or a number.
3. THE System SHALL NOT use the words "wasted" or "bad" to describe a purchase.
4. THE System SHALL give text on the Review_Card, the tiles, the pill, the grey leave out card and every Ending_Screen a contrast ratio of at least 4.5 to 1 in every state.
5. THE System SHALL use white text on the category colors the tokens file marks for white text.

*Carried from: review-and-dashboard R14.*

### Requirement 16: Load purchases, and recover when loading fails

**User Story:** As a reviewer, I want to know when purchases are loading and to try again if they fail, so that a hiccup never leaves me stuck.

#### Acceptance Criteria

1. WHILE `/api/purchases` has not responded, THE System SHALL show a loading state with the words "Getting your purchases", and SHALL NOT show a Review_Card or an Ending_Screen.
2. IF `/api/purchases` fails, times out after 10 seconds, or returns data in the wrong shape, THEN THE System SHALL show "We couldn't load your purchases. Your ratings are safe." and a primary button "Try again".
3. WHEN a person activates "Try again", THE System SHALL request `/api/purchases` again and show the loading state.
4. WHEN loading fails, THE System SHALL keep every saved Rating and Review unchanged.
5. THE System SHALL announce the loading and failure states to screen readers.

*Carried from: review-and-dashboard R17.*

### Requirement 17: Match the pictures

**User Story:** As the owner, I want all twelve screens to look like the reference pages, so that the app looks like the design.

#### Acceptance Criteria

1. THE System SHALL match each of 4.1 to 4.6 and 6.1 to 6.6 to its reference page at 390 x 844, within the tolerance of the visual check.
2. THE System SHALL take every color, size, space, corner, shadow and motion value from `design-reference/tokens.css`, and SHALL NOT use a one-off value.
3. WHEN a reference page draws a value that has no token and matches none, THE System SHALL ask the owner before adding a token.
4. THE System SHALL build each screen from the shared parts, and SHALL fix a shared part when it is wrong rather than copying it.
5. THE System SHALL keep every tap target at least 44px.
6. THE visual check SHALL cover 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 6.1, 6.2, 6.3, 6.4, 6.5 and 6.6.

## Confirmed by the owner

These four were suggested first and the owner has said yes to each. No reason was given.

1. **Leaving out covers one purchase, not the whole store.** Criterion 6.4.
2. **Pending purchases do not count in the number on 4.2.** Criterion 2.4.
3. **4.1 shows for at least 2.5 seconds, for sample data too.** Criterion 1.4. Connect with Plaid Requirement 4.5 says 1.5 seconds, so that wording changes (handoffs row 33).
4. **Closing the app during a Later review returns to the same purchase, and closing it during an ending returns to the Dashboard.** Criteria 9.5 and 9.6.
