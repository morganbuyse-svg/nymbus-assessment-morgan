# Requirements Document

## Introduction

Connect with Plaid covers screens 3.1 to 3.8. It is where someone decides whether to trust the app with bank data, so every requirement here is about trust: Plaid's own window handles the login, the connection is read-only, keys stay on the server, and when something goes wrong the person is told what happened, what is safe and what to do next.

Most of this already exists in code. The owner has connected Plaid's test bank with it. This spec states the whole behavior so it can be checked, and the design and tasks plan only what is different: the new 3.1 look and words, the new problem-screen pictures and buttons, the "needs a fresh login" card (3.7), the Delete my data sheet (3.8), the 24 spending types in the category mapping, the hosting notes, and the extra Plaid_Stand_In cases.

Sessions, secrets, the Masking_Gate and stable purchase ids are settled in `.kiro/specs/foundations/requirements.md`. This spec links to them and does not repeat them. It picks up rows 1 to 6, 8, 9 and 30 of `.kiro/specs/handoffs.md`, the 3.1 part of row 25, and the wording change in row 31. Rules carried from `.kiro/specs-archive/getting-started/requirements.md` (Requirements 8 to 14) are marked "Carried from" where they apply.

Not in this spec: the rest of the dashboard (it holds only the 3.7 card), the Reviews screens 4.1 to 4.6 and 6.1 to 6.6, the two-digit versus four-digit account question (see open items), custom categories, and OAuth banks.

## Glossary

- **System**: The Worth It app, including its screens and the Server.
- **Server**: The one small Node app that serves the built screens and the `/api` routes, and holds the Plaid keys.
- **Plaid_Window**: Plaid's own window (Plaid Link). The System does not build or restyle it and never asks for a bank login.
- **Plaid_Stand_In**: A fake Plaid used by automated tests, in both the Server (`FakePlaid`) and the browser (`FakeLauncher`). It needs no keys and makes no network call to Plaid.
- **Connection**: The link between a visitor and one Plaid Sandbox bank, kept on the Server in that visitor's Visitor_Session.
- **Visitor_Session**: As defined in Foundations.
- **Bank_Available**: As defined in Foundations.
- **Masking_Gate**: As defined in Foundations.
- **Approved_Fields**: As defined in Foundations.
- **Opaque_Id**: As defined in Foundations.
- **Link_Token**: The short-lived token the Server makes so the Plaid_Window can open.
- **Public_Token**: The one-time token the Plaid_Window returns on success. It is exchanged on the Server for an access token.
- **Update_Link_Token**: A Link_Token made from an existing Connection's access token with no products, so the Plaid_Window asks for a fresh login for the same Connection.
- **Needs_Login**: The state of a Connection when Plaid reports `ITEM_LOGIN_REQUIRED`. The Server tells the screens with a fixed reason code and never sends Plaid's error.
- **Fresh_Login_Card**: The shared amber card (`FreshLoginCard`) that shows screen 3.7 at the top of the dashboard.
- **Problem_Screen**: Screen 3.2, 3.3, 3.4, 3.5 or 3.6.
- **Connect_Screen**: Screen 3.1.
- **Delete_Sheet**: Screen 3.8, the sheet over the dashboard that asks "Delete everything?".
- **Import**: Getting purchases for the chosen Source until they are ready (screen 4.1).
- **Last_Week_Count**: The number of purchases dated in the seven days ending on the person's local date that are not refunds and not pending.
- **App_Category**: One of the 24 spending-type ids known to the app and allowed by the Masking_Gate. `everything-else` is one of the 24.
- **Category_Mapping**: The rules in `docs/plaid-category-rules.md` that turn a Plaid transaction's `personal_finance_category` into an App_Category, an empty category, or "left out".
- **Left_Out_Purchase**: A Plaid transaction that is income, a transfer, a credit card payment or a loan disbursement. It is never sent and never counted.
- **Setup_Record**: As defined in Foundations.
- **Pause_Choice**: The person's choice to pause or play motion. It is the `motionPaused` field of the Setup_Record, which is stored under the single key `worth-it/setup` beside the picks. It is not a key of its own.
- **Hosted_Mode**: The Server is run with the `HOSTED` environment setting, as described in Foundations Requirement 4.12.
- **Reduced_Motion**: The person's operating system setting to reduce motion.

## Requirements

### Requirement 1: Show the Connect screen (3.1)

**User Story:** As someone about to connect a bank, I want to see what Plaid does and what the app never does, so that I feel safe choosing.

#### Acceptance Criteria

1. THE Connect_Screen SHALL show the shared `ProgressBar` in the menu row with the words "3 of 3", in place of the "Step 3 of 3" tag.
2. THE Connect_Screen SHALL show the heading "Connect with Plaid" above the picture, and below it the text "See what you bought and decide what was worth it. Plaid links your bank securely, and we never see your login."
3. THE Connect_Screen SHALL show the three points "Read-only", "Masked accounts" and "Disconnect anytime" as real text in a list.
4. THE Connect_Screen SHALL show the primary button "Choose my bank" and the tertiary button "Try sample data".
5. WHEN a person activates Back on the Connect_Screen, THE System SHALL show screen 2.2, and THE Back button SHALL have the spoken label "Back to step 2".
6. THE Connect_Screen SHALL show a picture of a blue bank sized and placed as on `design-reference/screens/3.1-plaid-connect-your-bank.html`, with every color from `tokens.css`, and SHALL play both 3.1 rows of `design-reference/animations.md`: the four purchase cards stream out of the bank once, growing as they go (`card-from-bank`, 0.9s each, after 0.15s, 0.35s, 0.55s and 0.75s), and then the three points pop in after the cards (`shape-pop-in`, `time-enter`, after 0.95s, 1.1s and 1.25s).
7. WHERE Reduced_Motion is on, THE Connect_Screen SHALL show the finished picture and the three points straight away with nothing lost.
8. THE System SHALL NOT load any script from Plaid, or contact Plaid from the browser, until a person activates "Choose my bank".
9. THE System SHALL ship the text "Disconnect anytime" only in a release where the Delete_Sheet works end to end.
10. WHEN the Connect_Screen opens, THE System SHALL move keyboard focus to its heading.

*Carried from: getting-started R8.1, R8.2, R8.6. Handoffs rows 9 and 25 (3.1 part).*

### Requirement 2: Open Plaid's window safely

**User Story:** As someone connecting a bank, I want my login to go only to Plaid, so that the app never sees it.

#### Acceptance Criteria

1. WHILE Bank_Available is true, WHEN a person activates "Choose my bank", THE System SHALL ask the Server for a new Link_Token and open the Plaid_Window with it.
2. THE Server SHALL use only Plaid Sandbox and only the Transactions product, which is read-only.
3. THE System SHALL NOT ask for a bank login in any of its own screens, and SHALL NOT restyle the Plaid_Window.
4. WHEN "Choose my bank" is activated twice quickly, THE System SHALL open one Plaid_Window.
5. WHEN the Plaid_Window reports success, THE System SHALL send the Public_Token to the Server once, THE Server SHALL exchange it for an access token and keep that token in the Visitor_Session only, and THE System SHALL then show screen 4.1.
6. THE Server SHALL read purchases with Plaid's cursor-based transaction sync, SHALL read every page of an update before using any of it, and SHALL start again from the first page if Plaid reports the data changed while paging.
7. THE System SHALL pass the Link_Token and the Public_Token through the browser only as Plaid's flow requires, use each once, and SHALL NOT store or log either.
8. THE Server SHALL leave `days_requested` out of the Link_Token request, so that Plaid sends its default 90 days of history.
9. WHEN the Plaid_Window closes, THE System SHALL move keyboard focus to the screen it leads to, heading first.
10. THE Server SHALL NOT support OAuth banks.

*Carried from: getting-started R10, R15.6. Foundations R3 (secrets). Handoffs rows 2 and 8.*

### Requirement 3: Say plainly when no bank is offered

**User Story:** As someone running a copy with no Plaid keys, I want a short notice and a way forward, so that I am not stuck.

#### Acceptance Criteria

1. WHILE Bank_Available is false, WHEN a person activates "Choose my bank", THE Connect_Screen SHALL show the notice "Bank connection isn't set up in this copy of the app. Try sample data to look around." and move keyboard focus to "Try sample data".
2. WHILE Bank_Available is false, THE System SHALL NOT show a Problem_Screen or a "Try again" button for "Choose my bank".
3. THE System SHALL learn Bank_Available from the Server's `/api/config` answer and SHALL NOT receive any key or secret to do so.

*Carried from: getting-started R8.3 to R8.5.*

### Requirement 4: Try sample data

**User Story:** As someone reviewing this project, I want to try the app with no bank and no keys, so that I can see everything work.

#### Acceptance Criteria

1. WHEN a person activates "Try sample data", THE System SHALL set the Source to Sample for that visitor and show screen 4.1.
2. THE System SHALL serve Sample_Data with no Plaid keys and no login.
3. WHILE the Source is Sample, THE System SHALL NOT contact Plaid.
4. WHEN a person activates "Try sample data" while a Connection exists, THE Server SHALL end that Connection at Plaid before the Source becomes Sample.
5. THE System SHALL show screen 4.1 for at least 2.5 seconds when the Source is Sample.

*Carried from: getting-started R9, R11.3.*

### Requirement 5: Sort Plaid's categories into the 24 spending types

**User Story:** As someone who picked spending types, I want my bank purchases to land in those types, so that the review shows what I said is a choice.

#### Acceptance Criteria

1. THE Category_Mapping SHALL map `FOOD_AND_DRINK_FAST_FOOD` and `FOOD_AND_DRINK_VENDING_MACHINES` to `fast-food`.
2. THE Category_Mapping SHALL map `GENERAL_MERCHANDISE_CLOTHING_AND_ACCESSORIES` to `clothes`, `GENERAL_MERCHANDISE_ELECTRONICS` to `electronics`, `GENERAL_MERCHANDISE_BOOKSTORES_AND_NEWSSTANDS` to `books`, and `ENTERTAINMENT_VIDEO_GAMES` to `games`.
3. THE Category_Mapping SHALL map `PERSONAL_CARE_GYMS_AND_FITNESS_CENTERS` and `GENERAL_MERCHANDISE_SPORTING_GOODS` to `fitness`.
4. THE Category_Mapping SHALL map `TRANSPORTATION_GAS`, `TRANSPORTATION_PARKING` and `TRANSPORTATION_TOLLS` to `gas-and-parking`.
5. THE Category_Mapping SHALL map every other `PERSONAL_CARE_*` category to `personal-care`, and every `HOME_IMPROVEMENT_*` category to `home-goods`.
6. THE Category_Mapping SHALL map `GENERAL_MERCHANDISE_PET_SUPPLIES` and `MEDICAL_VETERINARY_SERVICES` to `pets`.
7. THE Category_Mapping SHALL map `GENERAL_MERCHANDISE_GIFTS_AND_NOVELTIES` and `GOVERNMENT_AND_NON_PROFIT_DONATIONS` to `gifts`.
8. THE Category_Mapping SHALL map every Plaid category not named in criteria 1 to 7 to the same App_Category it maps to in `docs/plaid-category-rules.md` before this spec.
9. IF Plaid gives no category, or a confidence of LOW or UNKNOWN, THEN THE Server SHALL send the purchase with an empty category, and THE Server SHALL check this before every other rule.
10. THE Masking_Gate SHALL accept exactly the 24 spending-type ids as App_Categories, `everything-else` being one of them, and SHALL send an empty category for any other value.
11. THE System SHALL keep each row of `data/sample-transactions.json` with its `plaidCategory`, and the `category` of each row that already has one SHALL equal what the Category_Mapping gives for that `plaidCategory`.
12. WHERE a row of `data/sample-transactions.json` has no category, THE System SHALL leave it empty, even though it has a `plaidCategory`. These are the 14 rows that need a category.
13. THE `data/sample-transactions.json` file SHALL contain at least one purchase for every new spending type except `games`, and SHALL NOT contain an invented `games` purchase.
14. THE System SHALL keep `docs/plaid-category-rules.md`, `server/plaid/classify.ts` and its copy in `scripts/plaid-sandbox-explore.mjs` saying the same thing.

*Carried from: getting-started R17.5, R17.7, R17.11. Handoffs rows 3 and 30. The 11 new ids are added to the app by Onboarding.*

### Requirement 6: Leave out money that is not a purchase

**User Story:** As someone who reviews choices, I want income, transfers and card payments kept out, so that totals show only spending.

#### Acceptance Criteria

1. THE Server SHALL leave income, transfers in and out, and credit card payments out of the data it sends and out of every count and total.
2. THE Server SHALL leave every `LOAN_DISBURSEMENTS_*` category out, in the same way as income and transfers.
3. WHEN a transaction has a confidence of LOW or UNKNOWN, THE Server SHALL send it with an empty category even if its category is income or a transfer.

*Carried from: getting-started R17.6. Suggested: criterion 2 (see open items).*

### Requirement 7: Tell people what went wrong and give them a way forward

**User Story:** As someone whose connection didn't work, I want to know what happened, what is safe and what to do, so that I never feel stuck or blamed.

#### Acceptance Criteria

1. WHEN a person closes the Plaid_Window before finishing and Plaid reports no error, THE System SHALL show screen 3.2 with "No bank connected yet" and the text "Plaid closed before you finished, so nothing was imported. Pick up again whenever you're ready."
2. IF Plaid or the bank reports an error when the Plaid_Window closes, or the Plaid_Window cannot load, or a Link_Token cannot be made, or the exchange fails, or the first sync fails for a reason other than the bank not being ready, THEN THE System SHALL show screen 3.3 with "That didn't connect" and the text "Something went wrong between Plaid and your bank. Nothing was imported, so it's safe to try again."
3. IF the bank is connected and, after 30 seconds of checking every 3 seconds, Plaid has not made the purchases ready, THEN THE System SHALL show screen 3.4 with "Your bank is taking its time" and the text "You're connected. Some banks need a few minutes to send purchases, and there's no need to log in again."
4. IF Plaid has made the purchases ready and the Last_Week_Count is 0, THEN THE System SHALL show screen 3.5 with "Nothing from this week yet" and the text "Your bank connected fine. New purchases will show up here as you spend."
5. IF the Server does not answer within 15 seconds, answers with a failure, or answers in a shape the screens cannot read, during setup or Import, THEN THE System SHALL show screen 3.6 with "We couldn't reach the app" and the text "Nothing was imported, and your picks are saved on this device. Check your connection, then try again."
6. THE System SHALL show "Try again" as the primary button on every Problem_Screen.
7. THE System SHALL show "Try sample data" on screens 3.2, 3.3 and 3.4 as an outlined secondary button, and on screen 3.5 as the tertiary button.
8. THE System SHALL NOT show "Try sample data" on screen 3.6, because the Sample_Data also comes from the Server.
9. THE System SHALL show "Connect a different bank" as the secondary button on screen 3.5.
10. THE System SHALL NOT show a Back button on screen 3.4.
11. WHEN a person activates "Try again" on screen 3.2 or 3.3, THE System SHALL open the Plaid_Window with a new Link_Token.
12. WHEN a person activates "Try again" on screen 3.4, THE System SHALL check the same Connection for purchases and show screen 4.1, without a new login.
13. WHEN a person activates "Try again" on screen 3.5, THE System SHALL check the same Connection for purchases and show screen 4.1.
14. WHEN a person activates "Connect a different bank" on screen 3.5, THE System SHALL open the Plaid_Window with a new Link_Token.
15. WHEN a person activates "Try again" on screen 3.6, THE System SHALL repeat the action that failed.
16. IF the Server reports Needs_Login during the first Import, THEN THE System SHALL show screen 3.3, and "Try again" there SHALL start a new Connection.
17. THE System SHALL NEVER show a raw error, an error code, a stack trace, a response body or text taken from Plaid or the Server on any screen.
18. THE System SHALL show screens 3.2 to 3.5 with a drawing on `light-purple` at the `picture-standard` height, with no confetti and no badge, the buttons at the bottom whatever the length of the text, and THE System SHALL show screen 3.6 with the drawing and layout of screen 3.3.
19. WHEN a Problem_Screen opens, THE System SHALL move keyboard focus to its heading and announce it to screen readers.
20. THE System SHALL give every Problem_Screen at least one button that leads forward.

*Carried from: getting-started R12.1 to R12.16, R19.5. Handoffs: screens 20, 21, 22, 25, 26 become 3.2 to 3.6.*

### Requirement 8: Retry and replace connections without harm

**User Story:** As someone who tries again, I want retries to be harmless, so that I never get duplicate purchases or lose ratings.

#### Acceptance Criteria

1. THE Server SHALL keep at most one Connection for each Visitor_Session.
2. WHEN a new Connection succeeds, THE Server SHALL replace the earlier one and ask Plaid to remove the earlier item.
3. IF removing an earlier item fails, THEN THE Server SHALL keep it on a retry list for the Visitor_Session, retry on the next sweep or on delete, and SHALL NOT show the failure to the person.
4. WHEN purchases are fetched again for the same Connection, THE Server SHALL merge them so that no purchase appears twice.
5. WHEN a pending purchase posts and Plaid gives it a new transaction id, THE Server SHALL keep the same Opaque_Id, so that the rating stays with the purchase.
6. THE Server SHALL exchange each Public_Token at most once, and a repeated request with the same Public_Token SHALL give the same result without creating a second Connection.
7. WHEN a person activates "Try again", "Try sample data" or "Connect a different bank", THE System SHALL keep every saved rating and the picks in the Setup_Record unchanged.
8. IF a sync or an exchange finishes after the Visitor_Session that started it was replaced or deleted, THEN THE Server SHALL discard the result, and for an exchange SHALL ask Plaid to remove the new Connection.

*Carried from: getting-started R13. Foundations R4.9, R6.*

### Requirement 9: Show a fresh-login card when the bank needs one (3.7)

**User Story:** As someone whose bank wants me to log in again, I want to know why new purchases stopped and fix it, so that my ratings stay safe and purchases keep coming.

#### Acceptance Criteria

1. WHEN the dashboard opens and the Source is Bank, THE System SHALL ask the Server once, in the background, whether the Connection needs a login, and SHALL show the dashboard straight away without waiting for the answer.
2. IF Plaid reports `ITEM_LOGIN_REQUIRED` for a Connection, THEN THE Server SHALL mark that Connection as Needs_Login and answer the screens with a fixed reason code only, and SHALL NOT send Plaid's error or its text.
3. WHILE a Connection is Needs_Login, THE dashboard SHALL show the Fresh_Login_Card above the switch with the title "Your bank needs a fresh login", the text "New purchases are paused. Your ratings are safe." and the secondary button "Log in with Plaid", and THE rest of the dashboard SHALL work as usual.
4. WHEN a person activates "Log in with Plaid", THE Server SHALL make an Update_Link_Token from that visitor's own Connection and THE System SHALL open the Plaid_Window with it.
5. THE Server SHALL make an Update_Link_Token only from the Connection in the Visitor_Session found by the cookie, and SHALL NOT accept an access token, Connection or session identifier from the request.
6. THE Server SHALL leave `products` out of an Update_Link_Token request.
7. WHEN the Plaid_Window for an Update_Link_Token reports success, THE System SHALL NOT send a Public_Token to the exchange route, THE Server SHALL keep the same access token, check for purchases again, and THE System SHALL then remove the Fresh_Login_Card.
8. WHEN the update succeeds, THE Server SHALL keep every purchase's Opaque_Id, so that every rating stays attached to its purchase.
9. IF the person closes the Plaid_Window for an Update_Link_Token, or it fails, THEN THE System SHALL keep the Fresh_Login_Card, keep the rest of the dashboard working, and SHALL NOT show screen 3.2 or 3.3.
10. WHEN "Log in with Plaid" is activated twice quickly, THE System SHALL open one Plaid_Window.
11. IF the check after a successful update reports Needs_Login again, THEN THE System SHALL keep the Fresh_Login_Card.
12. THE System SHALL NOT add a public route that causes the Needs_Login state.
13. WHEN the check answers that purchases are ready, either after a successful update or when the dashboard opens, THE System SHALL reload the purchases on the dashboard without showing the loading screen, and SHALL keep showing the current purchases until the new ones arrive.
14. THE System SHALL treat the check answers `ready` and `waiting` as logged in, and the answer `needs-login` as needing a login.

*New. Handoffs row 6. Suggested: criterion 1, the timing of the check (see open items).*

### Requirement 10: Delete everything on request (3.8)

**User Story:** As someone in control of my data, I want to delete everything and be sure it is gone, so that "Disconnect anytime" is true.

#### Acceptance Criteria

1. WHEN a person activates "Start over" in the Settings sheet, THE System SHALL show the Delete_Sheet with the heading "Delete everything?" and the text "This ends the bank connection and removes your purchases, categories and ratings. It can't be undone."
2. THE Delete_Sheet SHALL show the primary button "Yes, delete my data", the button "Keep my data", and a close button, as a shared `Sheet` with the shredder picture.
3. WHEN a person activates "Keep my data", the close button, or Escape, THE System SHALL close the Delete_Sheet and keep all data unchanged.
4. WHEN a person activates "Yes, delete my data", THE System SHALL do these in order: ask the Server to end the Connection at Plaid, delete the Visitor_Session, clear the browser, and then show screen 1.1.
5. IF Plaid reports the item is already gone or the access token is no longer valid, THEN THE Server SHALL treat the item as removed and carry on.
6. IF the Server step fails, THEN THE System SHALL stay on the Delete_Sheet, say "We couldn't delete everything. Your data is still here, and nothing was lost. Try again.", and keep "Yes, delete my data" available.
7. IF the Server step finished and only the browser step fails, THEN THE System SHALL say "We removed your bank connection, but couldn't clear this device. Try again."
8. WHILE the deletion runs, THE System SHALL show "Yes, delete my data" as loading with `aria-busy` set and SHALL ignore a second activation.
9. WHEN the browser is cleared, THE System SHALL remove every `worth-it/` key, clear the in-memory copies of the Setup_Record and of the picks, and then save a new empty Setup_Record that keeps only the Pause_Choice.
10. WHEN the deletion succeeds, THE System SHALL treat the person as new on the next visit, apart from the Pause_Choice kept in the new Setup_Record.
11. IF a deletion is requested while a Connection is still finishing, THEN THE Server SHALL drop the late result and ask Plaid to remove that Connection.
12. THE Delete_Sheet SHALL open over the dashboard, move keyboard focus into itself, and return focus to the opener when it closes.

*Carried from: getting-started R14. Handoffs rows 1, 4 and 9.*

### Requirement 11: Say plainly when the server forgets the bank

**User Story:** As someone returning after a server restart, I want to be told the bank connection ended and how to continue, so that I am not confused by missing purchases.

#### Acceptance Criteria

1. IF the Setup_Record says the Source is Bank and the Server answers that no Source is chosen, THEN THE System SHALL show the normal Connect_Screen, with the buttons "Choose my bank" and "Try sample data", and SHALL NOT show a notice that the bank connection ended.
2. IF the Setup_Record says the Source is Sample and the Server answers that no Source is chosen, THEN THE System SHALL set the Source to Sample again without showing anything.
3. WHILE the connection has ended and the person still has ratings, THE System SHALL keep the person's picks and saved ratings when it shows the Connect_Screen.
4. WHEN the person then connects a bank again, or chooses "Try sample data", after the connection has ended and while ratings exist, THE System SHALL clear every saved rating and the saved review, and SHALL start the First review again from the beginning: 4.1, 4.2, then the five cards. THE System SHALL keep the person's picks and the swipe hint's "seen" mark.
5. THE System SHALL NOT clear any ratings for the Fresh_Login_Card, or when the person presses "Try again" on a problem screen, or when a Sample person's Source is set again silently.

*Carried from: getting-started R12.17 to R12.20, Foundations R9.4. Changed by the owner after the walkthrough: no notice, and a fresh first review after connecting again.*

### Requirement 12: Keep secrets and personal details out of the browser

**User Story:** As someone trusting the app, I want secrets and personal details to stay on the server, so that nothing I connect can leak.

#### Acceptance Criteria

1. THE System SHALL follow Foundations Requirements 3, 4 and 5 for every Plaid route added or changed by this spec.
2. THE System SHALL show accounts only as "••" followed by two digits, as Foundations Requirement 5.3 sets.
3. THE Server SHALL send the screens only fixed reason codes when a Plaid call fails, and SHALL log only the error type and error code.
4. THE System SHALL NOT read `.env` or call Plaid when `npm test` runs.
5. THE System SHALL include a test that fails if a secret-shaped string, a Link_Token, a Public_Token or an access token appears in any Server response, cookie, log line or browser-side code.

*Carried from: getting-started R15, R17.3, R17.4. Suggested: criterion 2 (see open items).*

### Requirement 13: Work on a hosted link

**User Story:** As the owner, I want the app to run on a hosted link where each visitor sees only their own data, so that I can share a demo safely.

#### Acceptance Criteria

1. WHEN the Server runs in Hosted_Mode with `DATA_SOURCE` set to `plaid`, THE System SHALL offer each visitor both sample data and the Plaid Sandbox bank.
2. THE System SHALL keep each visitor's Connection, purchases and sync position in that visitor's Visitor_Session, so that no visitor can see, change or remove another's.
3. THE System SHALL include a test with two Visitor_Sessions that checks neither can read, change, update-login or delete the other's Connection or purchases, through every route this spec adds or changes.
4. THE Hosting section of `.kiro/steering/architecture.md` SHALL say the hosted link offers the Plaid Sandbox test bank as well as sample data, that the keys go in the host's settings page and never in the repo, and that a restart ends bank connections.
5. THE `.env.example` file SHALL list `TRUST_PROXY` and `HOSTED`, each with a blank value and a one-line comment.
6. WHEN the Server restarts, THE System SHALL treat every bank Connection as ended and apply Requirement 11.

*Carried from: Foundations R2.9, R3.2, R4. Handoffs: architecture hosting note.*

### Requirement 14: Test every case with the fake Plaid

**User Story:** As a developer, I want every Plaid case tested without keys, so that the tests run anywhere and never touch a real bank.

#### Acceptance Criteria

1. THE Plaid_Stand_In SHALL be able to play each of these: success, closed early, an error when the window closes, a Link_Token that fails, an exchange that fails, a bank not ready for N checks, a bank with no purchases, a bank with only old purchases, a sync that fails partway, a sync that changes while paging, a pending purchase that posts with a new id, a repeated Public_Token, removal that fails, removal of an item that is already gone, a bank that needs a login, a login that is fixed, an update window closed early, a row for each new spending type, and a `LOAN_DISBURSEMENTS` row.
2. THE System SHALL include at least one automated test for each edge case in the table in the design, using the Plaid_Stand_In, without Plaid keys.
3. THE System SHALL include a test for each Problem_Screen's trigger, words, buttons and focus, and a test that no screen ever shows raw error text.
4. THE System SHALL include a test that "Try again", "Try sample data" and "Connect a different bank" create no duplicate purchase and change no saved rating.
5. THE System SHALL include one example for every row of the category table in Requirement 5.
6. IF a test would call Plaid's network address, THEN THE System SHALL fail that test with a clear message.

*Carried from: getting-started R19. Handoffs row 5.*

### Requirement 15: Match the designs and reuse the shared parts

**User Story:** As the owner, I want each screen to match its design and use the shared parts, so that the app looks like one product.

#### Acceptance Criteria

1. THE System SHALL build screens 3.1 to 3.5, the Fresh_Login_Card and the Delete_Sheet to match their pages in `design-reference/screens` in layout, spacing, sizes, colors, type, icons, pictures and words.
2. THE System SHALL use the shared parts in `src/ui` (`ProgressBar`, `MenuRow`, `IconButton`, `PrimaryButton`, `SecondaryButton`, `TertiaryButton`, `Sheet`, `FreshLoginCard`) and SHALL fix a shared part that does not match the design system rather than copy it.
3. THE System SHALL take every color, size, space, corner, shadow and animation from `tokens.css`, with no one-off values.
4. THE System SHALL include screens 3.1 to 3.5 in `npm run visual`, compare only the sheet for 3.8, and compare only the card for 3.7.
5. THE `noLiterals` check SHALL cover every file this spec adds.
6. WHEN screen 3.1 is rebuilt, THE System SHALL remove its old picture height from the exceptions list in `layout.test.tsx`.
7. THE System SHALL use the layout in `design-system.md`: 20px side margins set once, 24px from a picture to the text below it, and 40px under the last button, with the picture reaching both edges on screens 3.2 to 3.6.
8. THE System SHALL give every button at least 44px, a spoken label, and the default, hover, focus, pressed and disabled states, and every Problem_Screen's primary button SHALL also have a loading state with `aria-busy`.
9. THE System SHALL keep color from working alone, use no red, and reach 4.5 to 1 contrast in every state.
10. WHERE Reduced_Motion is on, THE System SHALL show each screen's finished state straight away.

## Open items for the owner

These are the lines in `design-reference/connect-with-plaid-details.md` marked "Suggested". This spec uses each suggestion. Change any of them and the requirement named beside it changes with it.

1. **Account digits (Requirement 12.2).** Used: keep two digits, such as ••42. Your brief says "last four digits". The pictures, the steering files, Foundations and the Masking_Gate all use two, so I followed the details file. If you want four, Foundations R5.3 and R5.9, the sample data and every picture change too.
2. **How the app learns the bank needs a login (Requirement 9.1).** Used: one background check each time the dashboard opens with a bank connected. The dashboard shows straight away.
3. **The notice after a restart (Requirement 11.1).** Removed by the owner: the normal Connect_Screen shows, and connecting again starts the First review over (Requirement 11.4).
4. **How far back purchases go (Requirement 2.8).** Used: Plaid's default 90 days.
5. **`LOAN_DISBURSEMENTS` (Requirement 6.2).** Used: leave it out, like income and transfers.
