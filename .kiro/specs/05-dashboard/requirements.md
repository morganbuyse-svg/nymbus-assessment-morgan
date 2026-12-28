# Requirements Document

## Introduction

The Dashboard is the page people land on after they rate. It shows what felt worth it and makes it easy to keep rating. It covers screens 5.1 to 5.5, including the Settings sheet. The worth-it rate shows from the first rating, because waiting for five was a dead end.

From top to bottom the page holds: the switch and the ring, the two dollar totals, the banner, the All transactions card, the four most recent ratings, and "Your values".

Most of the Dashboard in code today is a gauge that needs five ratings. This spec states the whole behavior so it can be checked. The design and tasks plan only what is different.

**Build order.** This spec is built after Reviews (`.kiro/specs/04-reviews/requirements.md`) and matches it. Reviews removes Undo, `NiceJobScreen`, the `paused` and `niceJobPending` state and the old "Continue review" button, and gives the app one `back` action, plus `done`, `endEnding` and the `ending` state. This spec uses those and does not bring any of them back. It replaces Reviews' temporary Dashboard review button (Reviews Requirement 11.7 and 11.8) with the Banner, and moves the `data-ending-target` contract (Reviews Requirement 14) onto the Ring.

Sessions, the Masking_Gate and stable purchase ids are in `.kiro/specs/foundations/requirements.md`. Shared look, shared parts, sheets and motion rules are in `.kiro/specs/00-design-system/requirements.md`. The Fresh_Login_Card (Requirement 9) and the Delete my data screen 3.8 (Requirement 10) are in `.kiro/specs/03-connect-with-plaid/requirements.md`. Which purchases are ready to rate, and the review screens and endings, are in Reviews. This spec points to them and does not repeat them.

This spec picks up rows 10, 11 (the Dashboard part), 13, 14 and 32 of `.kiro/specs/handoffs.md`. Row 22 is already superseded by the design system. Row 26 stays open.

Where the owner's brief and `design-reference/screens.md` disagreed, the brief won, and `screens.md` and the data rules in `.kiro/steering/design-system.md` were updated to match. The places were: Settings has one choice (start over), "Your values" has no button, the recent list is the most recently rated, and the data rules on cents, "From N ratings" and left-out lists (see "Owner decisions").

## Glossary

- **System**: The Worth It app, including its screens and the Server.
- **Server**: As defined in Foundations.
- **Dashboard**: Screen 5.1, with its variants 5.2 (Categories view) and 5.3 (no ratings yet).
- **Dashboard_Heading**: The page heading "Your dashboard", hidden from the eye and not from screen readers, that can take keyboard focus.
- **Purchase**: One item from `/api/purchases`, with only the approved fields from Foundations.
- **Today**: The `today` date (`YYYY-MM-DD`) that `/api/purchases` sends with the purchases.
- **Rating**: One of Worth it, Not worth it or Left out, as defined in Reviews.
- **Ratings**: The Ratings of every purchase, kept by purchase `id` in the Rating_Store.
- **Rating_Store**: The browser storage that keeps Ratings and the Rating_Order. The Server stores none of it.
- **Rating_Order**: The order in which purchases were last rated, kept in the Rating_Store. Making a Rating, or changing one, moves that purchase to the front.
- **Counted_Purchase**: A Purchase in the latest purchase list that is not pending, is not a refund, and has a Rating of Worth it or Not worth it.
- **Rated_Money**: The sum, in whole cents, of the amounts of every Counted_Purchase.
- **Worth_It_Money**: The sum, in whole cents, of the amounts of the Counted_Purchases rated Worth it.
- **Not_Worth_It_Money**: Rated_Money minus Worth_It_Money.
- **Worth_It_Rate**: Worth_It_Money divided by Rated_Money, shown as a whole percent rounded half up.
- **Eligible_Purchase**: As defined in Reviews.
- **Ready_Count**: The number of Eligible_Purchases.
- **Ring**: The flat circle on the Dashboard that shows at most eight Ring_Pieces.
- **Ring_Category**: One of the seven categories, other than Everything else, with the most Rated_Money. Ties go to the category that comes first alphabetically by id.
- **Everything_Else_Piece**: The last Ring_Piece. It holds the Counted_Purchases of every category that is not a Ring_Category, together with those of the Everything else spending type.
- **Ring_Piece**: One slice of the Ring, with its category icon: one for each Ring_Category, then the Everything_Else_Piece when it has Rated_Money.
- **Category_Icon**: The 44px button at the start of a Ring_Piece.
- **Category_Count**: The number of categories that have a Counted_Purchase, counting every category and not the Ring_Pieces.
- **Ending_Target**: The element that carries `data-ending-target`, the middle of the Ring.
- **Switch**: The two-choice radio group "Color the graph by".
- **Worth_It_View**: The Switch choice "Worth it or not". Each Ring_Piece shows a worth it part and a not worth it part.
- **Categories_View**: The Switch choice "Categories". Every Ring_Piece is one color, `graph-blue`.
- **Selected_Piece**: The Ring_Piece whose Category_Icon has been tapped, or none.
- **Money_Cards**: The two white cards "Worth it" and "Not worth it".
- **Banner**: The 72px `sheen-worth-it` button that opens a Later_Review.
- **Later_Review**: As defined in Reviews. It opens at screen 6.1.
- **Ending_Screen**: As defined in Reviews.
- **All_Transactions_Card**: The 132px white card with the count and the bank picture.
- **Recent_List**: The card "Your recent ratings".
- **Purchase_Row**: The shared purchase row, one button that opens Purchase_Details.
- **Purchase_Details**: Screen 5.4.
- **Settings_Sheet**: Screen 5.5.
- **Values_Section**: The section "Your values" at the bottom of the Dashboard, on `values-purple`.
- **Values_Answers**: The answers saved from screen 2.2.
- **Fresh_Login_Card**: As defined in Connect with Plaid.
- **Start_Over**: Screen 3.8 and the action it confirms, as defined in Connect with Plaid.
- **Reduced_Motion**: The person's operating system setting to reduce motion.

## Requirements

### Requirement 1: Lay out the Dashboard

**User Story:** As someone checking my spending, I want one page in a fixed order, so that I always know where to look.

#### Acceptance Criteria

1. THE Dashboard SHALL show, from top to bottom: the Switch, the Ring, the Money_Cards, the Banner, the All_Transactions_Card, the Recent_List and the Values_Section.
2. THE Dashboard SHALL be one white page that scrolls, with a 56px menu row above the Switch holding the Settings button on the right.
3. THE Dashboard SHALL put 12 to 16px between its white cards.
4. THE Dashboard SHALL give only the Values_Section a full-width color block.
5. THE Dashboard SHALL build every part from the shared parts in the design system, and SHALL NOT draw its own.
6. THE Dashboard SHALL show the Settings button at 44 x 44px with the spoken label "Settings".
7. THE Dashboard SHALL NOT show a gauge, a "ratings left" heading or a category bar list.
8. THE Dashboard SHALL match its reference page (5.1, 5.2, 5.3) at 390 x 844 in layout, sizes, color and type.

*Changes archived review-and-dashboard (the gauge and bars). Handoff row 22 is superseded by design-system R10.*

### Requirement 2: Work out the rate and the totals

**User Story:** As someone who has rated a few purchases, I want to see the share I felt good about, so that I learn something from the first rating.

#### Acceptance Criteria

1. THE System SHALL add money in whole cents.
2. THE System SHALL count a Purchase only when it is a Counted_Purchase.
3. THE System SHALL leave pending purchases, refunds, Left out purchases, unrated purchases and purchases missing from the latest list out of every total, rate and piece.
4. THE System SHALL work out the Worth_It_Rate as Worth_It_Money divided by Rated_Money, rounded half up to a whole percent, with the `percentOf` function it shares with the Ring.
5. WHEN a person has made one Rating of Worth it or Not worth it, THE Dashboard SHALL show the Worth_It_Rate.
6. THE System SHALL make Worth_It_Money plus Not_Worth_It_Money equal Rated_Money.
7. THE Money_Cards SHALL show Worth_It_Money as "Worth it" with a check, and Not_Worth_It_Money as "Not worth it" with a cross, each with its amount in dollars and cents.
8. THE Money_Cards SHALL NOT be buttons.
9. IF Worth_It_Money is zero and at least one Counted_Purchase exists, THEN THE Money_Cards SHALL show "$0.00" for Worth it, and THE Dashboard SHALL show a Worth_It_Rate of "0%".
10. THE System SHALL NOT use the words "wasted" or "bad" for a rating.
11. THE Dashboard SHALL NOT say how many ratings its figures rest on, and SHALL NOT list under a total what was left out of it.

*Carried from: steering Data 3, 4, 5 and 7. Changes: the old five-rating wait. Handoff rows 10, 11 (Dashboard part), 13 and 14. "Needs a category" is out of scope, so it is not in the sum. Criterion 11 is the owner's decision.*

### Requirement 3: Draw the Ring

**User Story:** As someone looking at my spending, I want a picture of where the worth-it money went, so that I can see it at a glance, even when I spend in many categories.

#### Acceptance Criteria

1. THE Ring SHALL show at most eight Ring_Pieces: one for each Ring_Category, biggest Rated_Money first and clockwise from the top, then the Everything_Else_Piece last.
2. THE Ring SHALL show the Everything_Else_Piece only when it has Rated_Money above zero, and SHALL place it last whatever its size.
3. WHEN more than seven categories other than Everything else have a Counted_Purchase, THE Ring SHALL put the Counted_Purchases of every category beyond the seven biggest into the Everything_Else_Piece.
4. THE Ring SHALL size each Ring_Piece by its Rated_Money, SHALL raise a piece to 8% before scaling the pieces to fit, and SHALL leave no Ring_Piece smaller than 5% of the Ring after scaling, so that no slice disappears.
5. THE Ring SHALL work with any number of categories, including 24, and SHALL keep the sum of its pieces' Rated_Money equal to Rated_Money.
6. THE Ring SHALL show each Ring_Piece's real amounts in its spoken label and in the middle text, never the stretched size.
7. WHILE the Worth_It_View is chosen, THE Ring SHALL draw each Ring_Piece as its Category_Icon, then a worth it part in `worth-it-fill`, then a not worth it part in `not-worth-it-fill`, each with a 2px edge in its own edge color.
8. WHILE the Worth_It_View is chosen, THE Ring SHALL outline each Category_Icon in `worth-it-edge` when anything in the piece was worth it, and in `not-worth-it-edge` when nothing was.
9. WHILE no piece is selected in the Worth_It_View, THE Ring SHALL show the Worth_It_Rate, "worth-it rate" and "Tap a category to learn more" in the middle.
10. THE Ring SHALL draw each Category_Icon as a 44px button on the same 7-point wavy shape, with the spoken label "Shopping: $312.00, 79% worth it" style. The Everything_Else_Piece SHALL be spoken as "Everything else".
11. THE Ring SHALL be flat, with no shadow.
12. THE Ring SHALL announce its middle text in a polite live region when it changes.
13. THE Ring SHALL work out its pieces and its middle text itself, from the category totals the Dashboard passes it.

*Carried from: screen 5.1, `ringPieces` in `design-reference/helpers.js`, design-system R10.13 and R10.18. Changes the old "one piece for each category" rule, which broke at about 12 categories. With at most eight pieces, the worst case after scaling is one huge piece and seven small ones, and the smallest then takes 8 / 156 = 5.1% of the Ring.*

### Requirement 4: Switch the graph

**User Story:** As someone exploring my spending, I want to see it by worth it or by category, so that I can answer different questions.

#### Acceptance Criteria

1. THE Switch SHALL offer "Worth it or not" and "Categories", each 46px tall, as a `radiogroup` spoken as "Color the graph by".
2. WHEN the Dashboard first opens, THE Switch SHALL have "Worth it or not" chosen.
3. WHEN a person chooses "Categories", THE Ring SHALL draw every Ring_Piece in `graph-blue` with no worth it split.
4. WHILE the Categories_View is chosen and no piece is selected, THE Ring SHALL show Rated_Money in dollars and cents, "rated spending" and the Category_Count in the middle.
5. WHEN a person changes the Switch, THE System SHALL clear the Selected_Piece.
6. WHEN a person changes the Switch, THE Ring SHALL keep the same Ring_Pieces in the same order and sizes, and SHALL change only the fills.
7. THE Switch SHALL work with the arrow keys, as a `radiogroup` does.

*Carried from: screens 5.1 and 5.2, design-system R10.9. Criterion 4 uses cents, as the owner decided.*

### Requirement 5: Show one category

**User Story:** As someone curious about one kind of spending, I want to tap it and see my numbers, so that I can learn more without leaving the page.

#### Acceptance Criteria

1. WHEN a person taps a Category_Icon, THE Ring SHALL make that Ring_Piece the Selected_Piece.
2. WHILE a piece is selected in the Worth_It_View, THE Ring SHALL show in the middle that piece's rate, its name, and "$248.00 of $312.00 worth it" with the real amounts.
3. WHILE a piece is selected in the Categories_View, THE Ring SHALL show in the middle that piece's Rated_Money, its name, and its share of Rated_Money as "57% of rated spending".
4. WHILE a piece is selected, THE Ring SHALL fill its Category_Icon with `ink` with a white symbol, SHALL thicken its Ring_Piece, and SHALL set `aria-pressed` to true on it.
5. WHEN a person taps the Selected_Piece again, THE Ring SHALL clear the Selected_Piece and show the middle text for no selection.
6. WHEN a person taps a different Category_Icon, THE Ring SHALL select that piece instead.
7. WHEN the Selected_Piece no longer exists, THE System SHALL clear the Selected_Piece.
8. THE Ring SHALL show a piece's rate and share as whole percents rounded half up, with `percentOf`.

*Carried from: screens 5.1 and 5.2.*

### Requirement 6: Show the Banner

**User Story:** As someone who wants to rate more, I want one clear button that says how many are waiting, so that I can keep going.

#### Acceptance Criteria

1. WHILE the Ready_Count is above zero and a person has made at least one Rating of Worth it or Not worth it, THE Banner SHALL show "Keep rating" and "N purchases are ready", and "1 purchase is ready" for one.
2. WHILE the Ready_Count is above zero and no Counted_Purchase exists, THE Banner SHALL show "Start rating" and the same count line.
3. WHILE the Ready_Count is zero, THE Dashboard SHALL NOT show the Banner.
4. WHEN a person activates the Banner, THE System SHALL start a Later_Review and show screen 6.1.
5. THE Banner SHALL be one button 72px tall, with an icon of stacked cards, the words, and a 44px `ink` circle with a white arrow.
6. WHEN a Rating is cleared, THE Ready_Count SHALL go up by one and THE Banner SHALL show the new count.
7. WHEN a purchase is left out or rated, THE Ready_Count SHALL go down by one.
8. WHEN a person returns to the Dashboard from a Later_Review, THE Banner SHALL show the Ready_Count at that moment.
9. THE System SHALL take the Ready_Count from the same Eligible_Purchase rule that Reviews uses to fill a Later_Review.

*Carried from: screens 5.1 and 5.3. Replaces the temporary review button of Reviews R11.7 and R11.8, which was disabled with "You're all caught up." when nothing was left. The Banner goes away instead.*

### Requirement 7: Show the Recent_List

**User Story:** As someone who just rated, I want to see my latest ratings, so that I can check or change them.

#### Acceptance Criteria

1. THE Recent_List SHALL show four Counted_Purchases, most recently rated first, in one white card titled "Your recent ratings".
2. THE System SHALL order the Counted_Purchases that have a place in the Rating_Order by that order, and SHALL put any Counted_Purchase with no place in it after them, newest purchase date first, keeping the list order for the same date.
3. WHEN a rating is made or changed on Purchase_Details, THE Recent_List SHALL move that purchase to the top.
4. WHEN Back in a review takes back a Rating, THE System SHALL remove that purchase from the Rating_Order.
5. THE Recent_List SHALL NOT show Left out purchases, unrated purchases, pending purchases or refunds.
6. IF fewer than four Counted_Purchases exist, THEN THE Recent_List SHALL show all of them.
7. THE Purchase_Row SHALL be at least 68px tall and show the category icon, the store, the date and category as "Dec 19 · Dining out", the amount with cents, a 24px rating icon and an arrow.
8. THE Purchase_Row SHALL show a check on `sheen-worth-it` for Worth it and a cross on `sheen-not-worth-it-soft` for Not worth it.
9. IF a store name does not fit on one line, THEN THE Purchase_Row SHALL end it with "…".
10. THE Purchase_Row SHALL be one button with the spoken label "Rideline, $38.75, Dec 19, Rides, not worth it. See details".
11. WHEN a person activates a Purchase_Row, THE System SHALL show Purchase_Details for that purchase.
12. THE System SHALL save the Rating_Order in the Rating_Store.

*Chosen by the owner: "the four most recently rated". Reason not stated. Changes the screens.md wording "four newest ratings". The Rating_Order is new saved data, because Ratings have no time today. Ratings saved before it existed have no place in it, which is why criterion 2 puts them after.*

### Requirement 8: Change a rating from Purchase_Details

**User Story:** As someone who changed my mind, I want to change or clear a rating, so that my numbers are true.

#### Acceptance Criteria

1. WHEN Purchase_Details opens, THE System SHALL slide it in over the Dashboard, show the category shape, store, amount and category name, and show the two rating tiles with the current one chosen, with a 3px `ink` edge, a solid corner and `aria-pressed`.
2. THE Purchase_Details SHALL show Date, Card as "••42" style (last two digits only) and Status in a detail list.
3. WHEN a person taps the tile that is not chosen, THE System SHALL change the Rating to it straight away and announce the change.
4. WHEN a person taps the chosen tile, THE System SHALL clear the Rating, and THE purchase SHALL go back to the purchases waiting to be rated.
5. WHEN a person activates "Leave out", THE System SHALL set the Rating to Left out.
6. WHEN a Rating is cleared or set to Left out, THE Purchase_Details SHALL stay open with no tile chosen, and THE Dashboard SHALL drop the purchase from the Recent_List and every total.
7. WHILE a purchase has no Rating or is Left out, WHEN a person taps a tile on Purchase_Details, THE System SHALL set that Rating, announce it, put the purchase back in every total and at the top of the Recent_List, and take it out of the Ready_Count.
8. WHEN a person activates Back on Purchase_Details, THE System SHALL show the Dashboard at the same scroll position, with focus on the same Purchase_Row, or on the first Purchase_Row in the Recent_List if that row is gone.
9. THE Purchase_Details SHALL NOT let a person change the category.
10. WHERE Reduced_Motion is on, THE System SHALL show Purchase_Details with no slide.
11. THE Purchase_Details SHALL match its reference page (5.4) at 390 x 844.

*Carried from: screen 5.4, design-system R7.4. Criterion 7 fixes a gap: the reducer's `changeRating` ignored a purchase with no Rating. Criteria 6 and 8 were suggested items and the owner accepted them.*

### Requirement 9: Keep everything in step

**User Story:** As someone who changes a rating, I want every number to follow, so that I never see two answers.

#### Acceptance Criteria

1. WHEN a Rating is made, changed, cleared or set to Left out, THE System SHALL update the Ring, the Money_Cards, the Worth_It_Rate, the Banner and the Recent_List from the same Ratings in the same render.
2. WHEN a person returns from Purchase_Details, THE Dashboard SHALL already show the updated Ring, rate, Money_Cards and rating icon.
3. WHEN the latest purchase list changes, THE System SHALL work out every figure again from that list and the saved Ratings.
4. THE System SHALL work out every figure in pure functions that do not read the screen, storage or the network.

### Requirement 10: Show the Dashboard with no ratings

**User Story:** As someone who has not rated anything, I want a clear next step, so that I know how to begin.

#### Acceptance Criteria

1. WHILE no Counted_Purchase exists, THE Dashboard SHALL show the empty Ring in `empty-ring` with an `empty-ring-edge` outline, with gray icons for up to five categories waiting to be rated.
2. WHILE no Counted_Purchase exists, THE Ring SHALL show "No ratings yet" and "Rate a purchase to see your worth-it rate" in the middle.
3. WHILE no Counted_Purchase exists, THE Dashboard SHALL hide the Switch and the Money_Cards.
4. WHILE no Counted_Purchase exists and the Ready_Count is above zero, THE Dashboard SHALL show the Banner right under the Ring, with "Start rating".
5. WHILE no Counted_Purchase exists, THE Recent_List SHALL show the line "Your ratings will show up here".
6. WHILE no Counted_Purchase exists, THE Dashboard SHALL still show the All_Transactions_Card and the Values_Section.
7. WHEN the first Counted_Purchase appears, THE Dashboard SHALL show the Switch and the Money_Cards.
8. WHEN the last Counted_Purchase is cleared or left out, THE Dashboard SHALL go back to the no-ratings state.

*Carried from: screen 5.3.*

### Requirement 11: Show All transactions without opening it

**User Story:** As someone who wants to see everything, I want to know how many purchases there are, so that I know the app has them.

#### Acceptance Criteria

1. THE All_Transactions_Card SHALL be a white card 132px tall that shows the count of purchases in the month of Today, as "19 in December", and the bank picture.
2. THE All_Transactions_Card SHALL show an `ink` circle with a white arrow beside the count, as on screen 5.1, to suggest what it will do later. THE arrow SHALL be only a picture: THE All_Transactions_Card SHALL NOT contain a button, SHALL NOT take focus, and SHALL do nothing on tap.
3. THE All_Transactions_Card SHALL be read by a screen reader as text, and SHALL NOT be announced as a control.
4. WHEN the Dashboard opens and Reduced_Motion is off, THE All_Transactions_Card SHALL hover its three small cards up and down about 5px, out of step, twice (`card-hover`), and then stop.
5. WHERE Reduced_Motion is on, THE All_Transactions_Card SHALL show the cards still.
6. THE System SHALL take the month and the year from the text of Today, and SHALL NOT take them from the browser's date, so that sample data dated in December still says "in December" when the browser's date is in January.
7. THE System SHALL count in that month every Purchase that is not pending and not a refund, whether or not it is rated.
8. IF the response has no Today, THEN THE System SHALL use the browser's local date.
9. THE shared All_Transactions_Card part SHALL have no button inside it, and its conformance test SHALL check that.

*Changes design-system R10.12 (one button) and screens 5.1. The owner's brief says it can't be tapped yet. `/api/purchases` already sends `today`: the sample file's own date for sample data, and the browser's date, sent in the `X-Client-Date` header, for a bank.*

### Requirement 12: Show "Your values"

**User Story:** As someone who told the app what feels rewarding, I want to see my answers, so that I remember what I am measuring against.

#### Acceptance Criteria

1. THE Values_Section SHALL be the last section, full width on `values-purple`, with the heading "Your values" and under it the line "What feels the most rewarding". THE purple SHALL run to the very bottom of the page, with no white strip under it (design-system Requirement 4.13).
2. THE Values_Section SHALL show each of the Values_Answers as a white tag with its icon, using `raise-piece`.
3. THE Values_Section SHALL end with the large secondary button "Update my values", 26px under the Values_Answers, as on screen 3.7. THE button SHALL be a preview of what is next: it SHALL look normal, SHALL have `aria-disabled="true"`, and SHALL do nothing on tap.
4. THE Values_Section SHALL NOT show a details page link, or any sign of whether spending matches the values.
5. IF no Values_Answers are saved, THEN THE Dashboard SHALL NOT show the Values_Section.
6. THE shared Values_Section part SHALL have exactly one button, "Update my values", with `aria-disabled="true"` and no action, and its conformance test SHALL check that.

*Criterion 5 was a suggested item and the owner accepted it. Criteria 3 and 6 change the shared part and not a copy.*

### Requirement 13: Offer one choice in Settings

**User Story:** As someone who wants to begin again, I want to find "Start over" in one place, so that I can reset when I need to.

#### Acceptance Criteria

1. WHEN a person activates the Settings button, THE System SHALL open the Settings_Sheet from the bottom over a dark overlay.
2. THE Settings_Sheet SHALL show a close button and one row, "Start over".
3. THE Settings_Sheet SHALL NOT show "Change what feels rewarding" or "Change my spending types".
4. WHEN a person activates "Start over", THE System SHALL show Start_Over (screen 3.8).
5. WHEN a person closes the Settings_Sheet, THE System SHALL return focus to the Settings button.
6. THE Settings_Sheet SHALL hold focus while open, close with Escape, and make the page behind it inert, as design-system R11 defines.

*Handoff row 32 is picked up here. Onboarding task 5.4 hides the two rows and removes their wiring.*

### Requirement 14: Host the Fresh_Login_Card

**User Story:** As someone whose bank needs me to log in again, I want to be told while still using the app, so that my ratings stay useful.

#### Acceptance Criteria

1. WHILE the connection needs a fresh login, THE Dashboard SHALL show the Fresh_Login_Card at the top, above the Switch.
2. WHILE the Fresh_Login_Card shows, THE Dashboard SHALL keep every other part working.
3. WHEN the connection works again, THE Dashboard SHALL remove the Fresh_Login_Card.
4. WHEN the Dashboard opens, THE System SHALL show it before the answer about the connection arrives.
5. THE Dashboard SHALL NOT build the Fresh_Login_Card, ask Plaid for anything, or hold a Plaid token.

*Everything about the card, the request and the token is in Connect with Plaid Requirement 9. This spec only places it.*

### Requirement 15: Receive the endings

**User Story:** As someone finishing a review, I want the ending to land on the real ring, so that the move from the ending to my dashboard feels like one thing.

#### Acceptance Criteria

1. THE Ring SHALL carry `data-ending-target` on its middle in every state: the Worth_It_View, the Categories_View and the empty Ring of 5.3.
2. THE System SHALL keep the Dashboard mounted and already updated under every Ending_Screen, as Reviews Requirement 14.2 says.
3. WHEN an Ending_Screen starts, THE Dashboard SHALL scroll to the top before the ending's first frame, so that the Ending_Target is where the ending measures it.
4. THE Dashboard SHALL have a Dashboard_Heading, "Your dashboard", that can take keyboard focus.
5. WHEN an Ending_Screen ends or is skipped, THE Dashboard SHALL give keyboard focus to the Dashboard_Heading, as Reviews Requirements 9.12, 13.15 and 14 expect.
6. WHILE the Fresh_Login_Card shows above the Ring, THE Ending_Target SHALL still be the middle of the Ring and not a fixed point.

*Moves the `data-ending-target` contract of Reviews Requirement 14.1 from the gauge to the Ring. The Dashboard_Heading is hidden from the eye because the pictures show no heading.*

### Requirement 16: Work for everyone

**User Story:** As someone who uses a keyboard, a screen reader or reduced motion, I want the Dashboard to work for me, so that nothing is lost.

#### Acceptance Criteria

1. THE Dashboard SHALL give every tap target at least 44px.
2. THE Dashboard SHALL never use color alone: each rating shows a check or cross and a word, and each category has a name.
3. THE Dashboard SHALL reach 4.5 to 1 contrast for text in every state.
4. WHERE Reduced_Motion is on, THE Dashboard SHALL show its finished state straight away, with no slide, no hover and no growth.
5. THE Dashboard SHALL animate only `transform` and `opacity`.
6. THE Dashboard SHALL NOT use red.
7. THE Dashboard SHALL show accounts only as "••42".
8. THE Dashboard SHALL be built for a 390 x 844 screen with 20px side margins and 40px under the last element.

*Carried from: steering "Always" and "Layout".*

### Requirement 17: List the next steps in the README

**User Story:** As the owner, I want the things left out of this version written down, so that nobody builds them by accident and I can plan them.

#### Acceptance Criteria

1. THE README SHALL list, in its existing "What's next" section, these destinations that this version does not build: the full list behind "All transactions"; changing spending types or values after onboarding; a details page for "Your values" that shows whether spending matches them; a Spending page, or bottom tabs to reach it; changing a purchase's category, or making custom categories; and managing connected banks.
2. THE README SHALL NOT have a second next-steps section, and SHALL NOT list an item twice.
3. THE System SHALL NOT build any destination listed in criterion 1.
4. THE README SHALL say that people change their spending types or values by starting over.

## Owner decisions

1. Do not show "From N ratings". Steering Data rule 6 changed to match.
2. Show cents on the dashboard, such as "$546.70". Steering Data rule 5 changed to match.
3. Do not list left-out purchases under the totals. Steering Data rule 2 changed to match.
4. Four suggested items accepted: 5.4 stays open after a clear or leave out, focus falls back to the first row when the row is gone, the All transactions count leaves out pending purchases and refunds, and "Your values" is hidden when there are no answers.
5. The Recent_List is the four most recently rated. Reason not stated.
