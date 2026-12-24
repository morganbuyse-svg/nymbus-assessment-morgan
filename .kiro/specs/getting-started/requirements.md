# Requirements Document

## Introduction

Getting started takes someone new from "what is this?" to their first review. In a few taps they understand the value, say what they value, choose which spending is a choice for them, bring in purchases (sample data or a Plaid Sandbox test bank), see how many purchases came in over the last week, and land in the first review. They feel safe the whole way, and every problem screen gives them a way forward.

This spec covers epic 1 and this version's part of epic 5 in `docs/epics.md`. Its screens are 01 to 09, 19, 20, 21, 22 and 25 in `design-reference/screens.md`, plus the settings sheet and one new problem screen (server not answering), both described below. Screens 19, 22 and 25 move into this version because, once Plaid is real, a slow or empty bank can happen and nobody should get stuck.

It builds on the review-and-dashboard spec (`.kiro/specs/review-and-dashboard/`) and reuses its app, server, masking gate, `/api/purchases`, review flow and dashboard. Requirement 20 lists the places where this spec changes that spec's behavior.

Not in this spec: the Spending and All tabs, changing a purchase's category, manage bank (18), needs login (23), and custom categories (17). The tab bar stays hidden.

## Glossary

- **System**: The Worth It app, including its screens and the Server.
- **Server**: The one small Node app that serves the built screens and the `/api` routes, and holds the Plaid keys.
- **Plaid_Window**: Plaid's own window (Plaid Link). The System does not build or restyle it and never asks for a bank login.
- **Plaid_Stand_In**: A fake Plaid used by automated tests, in both the Server and the browser. It needs no keys and makes no network call to Plaid.
- **Intro_Screens**: Screens 01 to 04.
- **Setup_Screens**: Screens 05, 06 and 07.
- **Values**: The up to five things a person values, picked on screen 05 from the 12 tiles.
- **Spending_Types**: The categories a person marks as a choice on screen 06. They are the Discretionary_Categories of the review-and-dashboard spec.
- **Setup_Record**: What the browser keeps about getting started: Intro progress, Values, Spending_Types, the chosen Source, the pause choice and the furthest screen reached. It holds no purchases and no secrets.
- **Source**: Where purchases come from for one visitor: Sample or Bank.
- **Sample_Data**: The purchases in `data/sample-transactions.json`.
- **Bank_Available**: True when the Server has Plaid keys and is set to offer Plaid. Otherwise false.
- **Connection**: The link between a visitor and one Plaid Sandbox bank, kept on the Server.
- **Visitor_Session**: The Server's record for one browser. It holds the Source, the Connection's access token and sync position, and the purchases for that visitor, and nothing else. It is found by a random cookie.
- **Import**: Getting purchases for the chosen Source until they are ready, shown on screen 08.
- **Last_Week**: The seven days ending today, including today. For Sample_Data, "today" is the `today` value in the file.
- **Last_Week_Count**: The number of purchases dated in the Last_Week that are not refunds and not pending.
- **Eligible_Purchase**: A Discretionary_Purchase as defined in the review-and-dashboard spec, using the Spending_Types.
- **Problem_Screen**: Screen 20, 21, 22, 25 or the Server_Down_Screen.
- **Server_Down_Screen**: The new problem screen shown when the Server doesn't answer. It uses the screen 21 picture until it has its own.
- **Settings_Sheet**: The sheet opened by the Settings button in the dashboard's menu row.
- **Edit_Mode**: Screens 05 and 06 opened from the Settings_Sheet instead of from setup.
- **Start_Over**: The action behind "Yes, delete my data" on screen 19.
- **Plaid_Mapping**: The category rules in `docs/plaid-category-rules.md`.
- **Masking_Gate**: The one server function every purchase passes through before it leaves the Server.
- **Approved_Fields**: The fields listed in `.kiro/steering/data-and-privacy.md`.
- **Reduced_Motion**: The person's operating system setting to reduce motion.
- **Plaid_Hand_Off_Values**: The short-lived link token and public token that Plaid's flow passes through the browser.

## Requirements

### Requirement 1: Start in the right place

**User Story:** As a new person, I want to start at the welcome screen, and as a returning person I want to pick up where I left off, so that I never repeat steps or get lost.

#### Acceptance Criteria

1. WHEN the app opens and no Setup_Record exists, THE System SHALL show screen 01.
2. WHEN the app opens and the Setup_Record shows setup is unfinished, THE System SHALL show the first Setup_Screen whose picks are not yet complete, and SHALL NOT show the Intro_Screens again.
3. WHEN the app opens and the Setup_Record shows the Intro_Screens were not finished, THE System SHALL show screen 01.
4. WHEN the app opens, the Setup_Record shows a Source was chosen, and Import has not finished, THE System SHALL show screen 08 and resume the Import.
5. WHEN the app opens and Import has finished but the first review has not started, THE System SHALL show screen 09.
6. WHEN the app opens and the first review has started or finished, THE System SHALL follow the review-and-dashboard spec's routing.
7. IF the Setup_Record is missing, damaged or has an unknown version, THEN THE System SHALL treat the person as new and show screen 01, without an error message, and SHALL NOT delete saved ratings.
8. THE System SHALL consider setup finished once a Source is chosen and Import has finished.
9. THE System SHALL hide the tab bar on every screen in this spec.

### Requirement 2: Understand the value in a few taps

**User Story:** As a new person, I want a short introduction I can skip, so that I understand the value without being slowed down.

#### Acceptance Criteria

1. THE System SHALL show the Intro_Screens with the words and buttons given for screens 01 to 04 in `design-reference/screens.md`.
2. WHEN a person taps "Skip" on any Intro_Screen, THE System SHALL show screen 05.
3. WHEN a person taps "Get started", "Show me how" or "Continue", THE System SHALL show the next Intro_Screen.
4. WHEN a person taps "Start my transformation", THE System SHALL show screen 05.
5. WHEN a person activates Back on screen 02, 03 or 04, THE System SHALL show the previous Intro_Screen with its finished picture and no replay.
6. WHILE an Intro_Screen is shown, THE System SHALL show a pause and play button of at least 44px beside Skip.
7. WHEN a person pauses or plays the motion on one Intro_Screen, THE System SHALL keep that choice on the other Intro_Screens, and in the Setup_Record.
8. THE System SHALL keep the picture on the Intro_Screens as one continuous scene, with the ring starting each screen where the last one ended.
9. WHERE Reduced_Motion is on, THE Intro_Screens SHALL show their finished pictures with nothing turning and the pause button hidden.
10. WHERE Reduced_Motion is on, WHEN a person taps "Start my transformation" or Skip, THE System SHALL show screen 05 straight away.
11. THE Intro_Screens SHALL need only taps and no typing.

### Requirement 3: Say what you value

**User Story:** As someone getting serious about my finances, I want to name what matters to me first, so that the app starts from my values.

#### Acceptance Criteria

1. THE System SHALL show screen 05 with the tag "Step 1 of 3", the count "N of 5 picked", the heading, the supporting text and the 12 tiles given in `design-reference/screens.md`.
2. WHEN screen 05 opens during setup with no earlier picks, THE System SHALL show no tile picked and the "Next, pick spending" button disabled.
3. WHEN a person taps an unpicked tile and fewer than five tiles are picked, THE System SHALL pick it, show the check and outline, and set `aria-pressed` to true.
4. WHEN a person taps a picked tile, THE System SHALL unpick it and set `aria-pressed` to false.
5. WHILE five tiles are picked, THE System SHALL fade and disable the unpicked tiles.
6. WHILE at least one tile is picked, THE System SHALL enable the "Next, pick spending" button.
7. WHEN a person activates "Next, pick spending", THE System SHALL show screen 06.
8. WHEN a person changes a pick, THE System SHALL save the Values in the Setup_Record straight away.
9. WHEN a person returns to screen 05, THE System SHALL show the saved Values as picked.
10. WHEN a person picks or unpicks a tile, THE System SHALL announce the new count to screen readers in a polite live region.
11. THE System SHALL use the Values only to show them back on screen 05.

### Requirement 4: Choose which spending is a choice

**User Story:** As someone who knows my own life, I want to say which kinds of spending are a choice for me, so that I only review those.

#### Acceptance Criteria

1. THE System SHALL show screen 06 with the tag "Step 2 of 3", the heading, the supporting text and the 13 category cards given in `design-reference/screens.md`.
2. WHEN screen 06 opens during setup with no earlier picks, THE System SHALL show no card picked and the "Next, bring in purchases" button disabled.
3. WHEN a person taps a card, THE System SHALL toggle it, set `aria-pressed` to match, and save the Spending_Types in the Setup_Record straight away.
4. WHILE at least one card is picked, THE System SHALL enable the "Next, bring in purchases" button.
5. WHEN a person activates "Next, bring in purchases", THE System SHALL show screen 07.
6. WHEN a person activates Back on screen 06, THE System SHALL show screen 05 with the saved Values.
7. WHEN a person returns to screen 06, THE System SHALL show the saved Spending_Types as picked.
8. THE System SHALL use the saved Spending_Types as the Discretionary_Categories in every review, in place of the fixed list in the review-and-dashboard spec.
9. THE System SHALL keep the list on screen 06 scrollable, with the last 28px fading to show there is more.

### Requirement 5: Keep picks if someone leaves

**User Story:** As a new person, I want my picks kept if I leave partway, so that I never have to choose twice.

#### Acceptance Criteria

1. WHEN a person closes the app or reloads the page during setup, THE System SHALL keep every pick made so far.
2. WHEN a person returns, THE System SHALL show the screen from Requirement 1 with the saved picks.
3. IF the browser's storage is unavailable, THEN THE System SHALL keep working from memory for the current visit and show nothing alarming.
4. THE System SHALL store no purchases, tokens or keys in the Setup_Record.

### Requirement 6: Make the first review work with any picks

**User Story:** As a person with few or unusual picks, I want the first review to still work, so that I always get somewhere useful.

#### Acceptance Criteria

1. WHERE a person picked exactly one Spending_Type, THE System SHALL build the first review from that type's purchases, using the review-and-dashboard spec's fill rule.
2. IF no Eligible_Purchase exists after Import, THEN THE System SHALL show "See my dashboard" on screen 09 and open the dashboard's empty state.
3. WHILE the dashboard shows its empty state because no Eligible_Purchase exists, THE System SHALL show "There's nothing to review yet.", the line "Your recent purchases don't match the spending types you picked.", and a secondary button "Change my spending types".
4. WHEN a person activates "Change my spending types" from the empty state, THE System SHALL open screen 06 in Edit_Mode.
5. WHEN a person saves Spending_Types in Edit_Mode and at least one Eligible_Purchase now exists and the first review has not started, THE System SHALL start the first review.
6. THE System SHALL treat a Spending_Type with no purchases as valid, and SHALL NOT warn the person about it.

### Requirement 7: Change values and spending types later

**User Story:** As someone whose answers change, I want to change my values and spending types after setup, so that the promise on screen 05 is true.

#### Acceptance Criteria

1. THE Dashboard SHALL show a Settings button of 44 x 44px with a spoken label "Settings" in its menu row.
2. WHEN a person activates the Settings button, THE System SHALL open the Settings_Sheet over a dark overlay, with a close button and the rows "Change my values", "Change my spending types" and "Start over".
3. WHEN a person activates "Change my values", THE System SHALL show screen 05 in Edit_Mode with the saved Values picked.
4. WHEN a person activates "Change my spending types", THE System SHALL show screen 06 in Edit_Mode with the saved Spending_Types picked.
5. WHILE a screen is in Edit_Mode, THE System SHALL replace the step tag with the count, replace the primary button label with "Save", and show a close button in the menu row.
6. WHEN a person activates "Save" in Edit_Mode, THE System SHALL save the picks and show the dashboard.
7. WHEN a person closes a screen in Edit_Mode, THE System SHALL discard unsaved changes and show the dashboard.
8. WHEN Spending_Types are saved, THE System SHALL keep every saved Rating and SHALL keep counting it in the dashboard's rate, total and category rows, including for types no longer picked.
9. WHEN Spending_Types are saved, THE System SHALL keep the saved Review_Set of an unfinished review, and SHALL use the new Spending_Types for every review started afterwards.
10. WHEN the Settings_Sheet opens, THE System SHALL move keyboard focus into it, and WHEN it closes, return focus to the Settings button.
11. WHEN a person presses Escape while the Settings_Sheet is open, THE System SHALL close it.

### Requirement 8: Offer a safe way to bring in purchases

**User Story:** As someone careful with my money, I want to know what happens before I connect, so that I feel safe choosing.

#### Acceptance Criteria

1. THE System SHALL show screen 07 with the tag "Step 3 of 3", the heading "Connect with Plaid", the supporting text, the three points "Read-only", "Masked accounts" and "Yours to delete" as a real list, the primary button "Choose my bank" and the tertiary button "Try sample data", as given in `design-reference/screens.md`.
2. WHEN a person activates Back on screen 07, THE System SHALL show screen 06 with the saved Spending_Types.
3. WHILE Bank_Available is false, WHEN a person activates "Choose my bank", THE System SHALL show the notice "Bank connection isn't set up in this copy of the app. Try sample data to look around." on screen 07 and move keyboard focus to "Try sample data".
4. WHILE Bank_Available is false, THE System SHALL NOT show a Problem_Screen or a "Try again" button for "Choose my bank".
5. THE System SHALL learn Bank_Available from the Server and SHALL NOT receive any key or secret to do so.
6. THE System SHALL NOT load any script from Plaid, or contact Plaid from the browser, until a person activates "Choose my bank".
7. THE System SHALL NEVER ask for a bank login in its own screens.

### Requirement 9: Try sample data

**User Story:** As someone reviewing this project, I want to try the app with sample data and no keys or account, so that I can see everything work.

#### Acceptance Criteria

1. WHEN a person activates "Try sample data" on screen 07 or on a Problem_Screen, THE System SHALL set the Source to Sample for that visitor and show screen 08.
2. THE System SHALL serve the Sample_Data without any Plaid keys and without a login.
3. WHILE the Source is Sample, THE System SHALL NOT contact Plaid.
4. WHEN a person activates "Try sample data" while a Connection exists, THE System SHALL end that Connection as in Requirement 13 before the Source becomes Sample.
5. THE System SHALL pass every Sample_Data purchase through the Masking_Gate.

### Requirement 10: Connect a test bank through Plaid Sandbox

**User Story:** As someone who wants to see the real flow, I want to connect Plaid's test bank, so that I can see how the app handles a bank.

#### Acceptance Criteria

1. WHILE Bank_Available is true, WHEN a person activates "Choose my bank", THE System SHALL ask the Server for a new link token and open the Plaid_Window with it.
2. THE Server SHALL create link tokens, exchange public tokens and fetch purchases using Plaid's current documented endpoints at `https://sandbox.plaid.com`.
3. IF the Plaid environment setting is anything other than `sandbox`, THEN THE Server SHALL refuse to turn on Plaid and print a message that names the setting and says only Sandbox is supported, with no secret in it.
4. WHEN the Plaid_Window reports success, THE System SHALL send the public token to the Server once, and THE Server SHALL exchange it for an access token and keep that token in the Visitor_Session only.
5. WHEN the exchange succeeds, THE System SHALL show screen 08.
6. THE System SHALL NOT open a second Plaid_Window while one is open, including when "Choose my bank" is activated twice quickly.
7. WHEN the Plaid_Window closes, THE System SHALL move keyboard focus to the screen it leads to, naming the heading first.
8. THE Server SHALL fetch purchases with Plaid's cursor-based transaction sync, and SHALL read every page of an update before using any of it.
9. IF Plaid reports that the sync changed while it was paging, THEN THE Server SHALL start that sync again from the first page.
10. THE Server SHALL work with the Sandbox test bank and the test user's login, and SHALL NOT support OAuth banks in this version.

### Requirement 11: Show importing, then the last week

**User Story:** As someone waiting, I want calm, clear progress and then a first reward, so that the wait feels short and the result feels earned.

#### Acceptance Criteria

1. WHEN Import starts for either Source, THE System SHALL show screen 08 with the tag "Private and read-only", the heading "Categorizing your spending", and the three steps Connected, Collecting and Sorting.
2. THE System SHALL show each step as done, in progress or waiting, and SHALL announce the status of each step to screen readers.
3. WHEN the Source is Sample, THE System SHALL show screen 08 for at least 1.5 seconds.
4. WHILE Import has not finished, THE System SHALL check the Server for purchases every 3 seconds.
5. WHEN the purchases are ready and the Last_Week_Count is at least 1, THE System SHALL show screen 09 with the badge text "N purchases in the last week" as the heading, or "1 purchase in the last week" for a count of 1.
6. THE System SHALL NOT say on screen 09 that the person chose the purchases.
7. WHEN a person activates "Classify my choices" on screen 09 and at least one Eligible_Purchase exists, THE System SHALL start the first review.
8. WHILE the screen 08 or 09 picture is moving, THE System SHALL show a pause and play button of at least 44px, and pausing SHALL NOT stop Import or hide the way forward.
9. WHERE Reduced_Motion is on, THE System SHALL show the finished picture on screens 08 and 09 and hide the pause button.
10. WHEN Import finishes, THE System SHALL save in the Setup_Record that setup is finished.
11. THE System SHALL leave pending purchases and refunds out of the Last_Week_Count.

### Requirement 12: Tell people what went wrong, and give them a way forward

**User Story:** As someone whose connection didn't work, I want to know what happened and what to do, so that I never feel stuck or blamed.

#### Acceptance Criteria

1. WHEN a person closes the Plaid_Window before finishing and Plaid reports no error, THE System SHALL show screen 20 with "No bank connected yet" and the supporting text from `design-reference/screens.md`.
2. IF Plaid reports an error when the Plaid_Window closes, or the Plaid_Window cannot load, or a link token cannot be made, or the exchange fails, or a sync fails for any reason other than the bank not being ready, THEN THE System SHALL show screen 21 with "That didn't connect" and the supporting text from `design-reference/screens.md`.
3. IF the bank is connected and, after 30 seconds of checking, Plaid has not yet made the bank's purchases ready, THEN THE System SHALL show screen 22 with "Your bank is taking its time" and the supporting text from `design-reference/screens.md`.
4. IF Plaid has made the bank's purchases ready and the Last_Week_Count is 0, THEN THE System SHALL show screen 25 with "Nothing from this week yet" and the supporting text from `design-reference/screens.md`.
5. IF the Server does not answer within 15 seconds, answers with a failure, or answers with data in the wrong shape during setup or Import, THEN THE System SHALL show the Server_Down_Screen with the heading "We couldn't reach the app", the text "Nothing was imported, and your picks are saved on this device. Check your connection, then try again.", and a primary button "Try again".
6. THE System SHALL NOT offer "Try sample data" on the Server_Down_Screen, because the Sample_Data also comes from the Server.
7. THE System SHALL offer a "Try sample data" button on screens 20, 21, 22 and 25.
8. WHEN a person activates "Try again" on screen 20 or 21, THE System SHALL open the Plaid_Window with a new link token.
9. WHEN a person activates "Try again" on screen 22, THE System SHALL check the same Connection for purchases and show screen 08, without a new login.
10. WHEN a person activates "Try again" on screen 25, THE System SHALL check the same Connection for purchases and show screen 08.
11. WHEN a person activates "Connect a different bank" on screen 25, THE System SHALL open the Plaid_Window with a new link token.
12. WHEN a person activates "Try again" on the Server_Down_Screen, THE System SHALL repeat the action that failed.
13. THE System SHALL show each Problem_Screen with the `picture-standard` height, its buttons at the bottom whatever the length of the text, and the primary button "Try again".
14. THE System SHALL NEVER show a raw error, an error code, a stack trace, a response body or text taken from Plaid or the Server on any screen.
15. WHEN a Problem_Screen opens, THE System SHALL move keyboard focus to its heading and announce it to screen readers.
16. THE System SHALL give every Problem_Screen at least one button that leads forward.
17. WHILE the first review has not started, WHEN the Server forgets a finished setup's Connection, for example after a restart, and the Source was Bank, THE System SHALL show screen 07 with the notice "Your session ended, so the bank connection closed. Your picks and ratings are safe. Choose your bank again, or try sample data."
18. WHEN the Server forgets a finished setup's Source and the Source was Sample, THE System SHALL set the Source to Sample again without showing anything.
19. WHILE the first review has started and Bank_Available is true, WHEN the Server forgets a Bank Connection, THE System SHALL show screen 07 with the notice "Your session ended, so the bank connection closed. Your picks and ratings are safe. Choose your bank again.", and SHALL NOT show "Try sample data".
20. WHILE the first review has started and Bank_Available is false, WHEN the Server forgets a Bank Connection, THE System SHALL show screen 07 with the notice from criterion 17 and the "Try sample data" button.

### Requirement 13: Retry safely

**User Story:** As someone who tries again, I want retries to be harmless, so that I never get duplicate purchases or lose ratings.

#### Acceptance Criteria

1. THE Server SHALL keep at most one Connection for each Visitor_Session.
2. WHEN a new Connection succeeds, THE Server SHALL replace the earlier one and ask Plaid to remove the earlier Item.
3. IF removing an earlier Item fails, THEN THE Server SHALL keep that Item on a list for the Visitor_Session, retry removal when the visitor starts over or the session ends, and SHALL NOT show the failure to the person.
4. WHEN purchases are fetched again for the same Connection, THE Server SHALL merge them by Plaid's own transaction identifier, so that no purchase appears twice.
5. THE Server SHALL give each purchase an opaque `id` that stays the same across repeated fetches of the same Connection.
6. WHEN a pending purchase posts and Plaid gives it a new transaction identifier, THE Server SHALL keep the same opaque `id`.
7. WHEN a purchase is removed by Plaid, THE Server SHALL stop sending it.
8. THE Server SHALL exchange each public token at most once, and a repeated request with the same public token SHALL give the same result without creating a second Connection.
9. WHEN a person activates "Try again", "Try sample data" or "Connect a different bank", THE System SHALL keep every saved Rating and the Setup_Record's picks unchanged.
10. THE System SHALL allow the Source to change only before the first review starts, through Start_Over, or when the Connection is gone and Bank_Available is false.
11. WHEN the Source changes, THE System SHALL show only purchases from the new Source.

### Requirement 14: Start over

**User Story:** As someone who wants a clean slate, I want to delete everything, so that I stay in control of my data.

#### Acceptance Criteria

1. WHEN a person activates "Start over" in the Settings_Sheet, THE System SHALL show screen 19 with the heading "Delete everything?" and the text "This ends the bank connection and removes your purchases, categories and ratings. It can't be undone."
2. THE System SHALL show on screen 19 the primary-weight button "Yes, delete my data", the button "Keep my data", and a close button.
3. WHEN a person activates "Keep my data" or the close button, THE System SHALL close screen 19 and keep all data unchanged, returning to the dashboard.
4. WHEN a person activates "Yes, delete my data" and a Connection exists, THE Server SHALL ask Plaid to remove the Item before anything else is cleared.
5. IF Plaid reports the Item is already gone or the access token is no longer valid, THEN THE Server SHALL treat the Item as removed and carry on.
6. WHEN the Item is removed or no Connection exists, THE Server SHALL delete the Visitor_Session, its purchases, its access token and every Item on its retry list.
7. WHEN the Server has finished, THE System SHALL clear the Setup_Record, every Rating, every Review_Set and the review's saved state in the browser, and show screen 01.
8. IF any step of Start_Over fails, THEN THE System SHALL stay on screen 19, say "We couldn't delete everything. Your data is still here, and nothing was lost. Try again.", keep "Yes, delete my data" available for another try, and SHALL NOT show screen 01.
9. IF the Server finished but the browser could not clear its own storage, THEN THE System SHALL say "We removed your bank connection, but couldn't clear this device. Try again."
10. WHILE Start_Over runs, THE System SHALL show "Yes, delete my data" as loading with `aria-busy` set and ignore a second activation.
11. WHEN Start_Over succeeds, THE System SHALL treat the person as new on the next visit.
12. THE System SHALL give screen 19 a spoken heading and move keyboard focus to it when it opens, and close it on Escape.

### Requirement 15: Keep keys and tokens on the server

**User Story:** As someone trusting the app, I want secrets to stay where they belong, so that nothing I connect can leak.

#### Acceptance Criteria

1. THE Server SHALL read the Plaid client ID, secret and environment from environment variables only.
2. THE System SHALL include a `.env.example` file listing every environment variable the app reads, each with a blank value and a one-line comment.
3. THE Server SHALL treat a blank environment variable as not set.
4. THE System SHALL keep `.env` and every `.env.*` file except `.env.example` out of git.
5. THE System SHALL NOT send a Plaid key, secret or access token to the browser, in a response, a cookie, a URL, a script or an error.
6. THE System SHALL pass the Plaid_Hand_Off_Values through the browser only as Plaid's flow requires, use each once, and SHALL NOT store or log them.
7. THE Server SHALL NOT write any key, token, Plaid_Hand_Off_Value, request body, response body or purchase detail to its logs.
8. WHEN a Plaid call fails, THE Server SHALL log only the error type and error code, and SHALL return only a fixed, safe reason code to the browser.
9. THE System SHALL include a test that fails if a secret-shaped string, or the value of any environment variable the tests set, appears in any Server response, cookie, log line or browser-side code.
10. WHILE Bank_Available is false, THE Server SHALL start and serve everything else, and SHALL NOT call Plaid.
11. IF Plaid is turned on and the client ID or secret is missing, THEN THE Server SHALL refuse to start and print a message naming the missing variable, with no value in it.

### Requirement 16: Keep each visitor's data private

**User Story:** As someone using a hosted copy, I want my bank data to be visible only to me, so that other visitors can never see it.

#### Acceptance Criteria

1. WHEN a person first chooses a Source, THE Server SHALL create a Visitor_Session and set a cookie holding a random identifier of at least 128 bits, with `HttpOnly` and `SameSite=Lax`, and `Secure` whenever the page is served over HTTPS.
2. THE Server SHALL answer `/api/purchases` and every Plaid route using only the Visitor_Session found by that cookie.
3. THE Server SHALL NOT accept a session identifier, access token or Item identifier from the request's body, query or headers.
4. IF a request has no cookie or an unknown one, THEN THE Server SHALL answer `/api/purchases` with a fixed reason code meaning no Source is chosen, and no purchases.
5. THE Server SHALL keep each Visitor_Session's access token and purchases in separate records, so that no code path can read another visitor's.
6. WHEN a Visitor_Session has been idle for 24 hours, THE Server SHALL delete it and ask Plaid to remove its Connection.
7. THE Server SHALL reject a state-changing request that comes from another origin.
8. THE Server SHALL limit how often one visitor can ask for link tokens and fetch purchases.
9. THE System SHALL include a test with two Visitor_Sessions, each with its own Connection, that checks neither can read, change or remove the other's data.
10. THE Server SHALL NOT use another visitor's purchases to answer any request.

### Requirement 17: Mask every Plaid purchase and follow the category rules

**User Story:** As someone sharing real-looking bank data, I want only the details the screens need to reach my browser, so that my personal information stays private.

#### Acceptance Criteria

1. THE Server SHALL pass every Plaid purchase through the Masking_Gate before it leaves the Server.
2. THE Masking_Gate SHALL output only the Approved_Fields for Plaid purchases, and SHALL drop every other field, including Plaid transaction IDs, account IDs, locations, raw Plaid categories, and fields it has never seen.
3. THE Masking_Gate SHALL set `account` from the account's mask as "••" followed by its last two characters.
4. IF a Plaid purchase has no account mask, THEN THE Masking_Gate SHALL set `account` to an empty string and THE System SHALL show no account text for it.
5. THE Server SHALL map each Plaid category to an app category exactly as `docs/plaid-category-rules.md` says.
6. THE Server SHALL leave income, transfers in and out, and credit card payments out of the data it sends, and out of every count and total.
7. WHEN Plaid gives no category or low or unknown confidence, THE Server SHALL send the purchase with an empty category, so that `needsCategory` is true.
8. THE Masking_Gate SHALL take `store` from the merchant name when Plaid has one, and otherwise from the transaction name, with every run of four or more digits removed and the result no longer than 40 characters.
9. THE Server SHALL send `pending` as true for a pending purchase, and `isRefund` as true exactly when the amount is negative.
10. THE System SHALL include a test that feeds the Masking_Gate messy Plaid-shaped data and checks that only the Approved_Fields come out.
11. THE System SHALL include tests that check each mapping row in `docs/plaid-category-rules.md`, using small made-up examples for rules the Sandbox data cannot show.

### Requirement 18: Work for everyone

**User Story:** As someone who can't swipe, uses a screen reader, or has reduced motion on, I want every screen to work for me, so that getting started is open to everyone.

#### Acceptance Criteria

1. THE System SHALL give every button in this spec a spoken label, a size of at least 44px, and the states default, hover, focus, pressed and disabled.
2. THE System SHALL give the primary and secondary buttons in this spec a loading state that changes the label and sets `aria-busy`.
3. WHEN a screen opens, THE System SHALL move keyboard focus to its heading or its first useful control, and SHALL keep the order of the menu row, tag, heading and supporting text.
4. THE System SHALL allow every action in this spec with the keyboard alone, and SHALL show a 3px focus ring 3px outside each control.
5. THE System SHALL give text in every state a contrast ratio of at least 4.5 to 1, and SHALL NOT use color alone to show a picked state or a step's status.
6. WHERE Reduced_Motion is on, THE System SHALL show each screen's finished state straight away, with nothing lost.
7. THE System SHALL NOT use red anywhere in this spec.
8. THE System SHALL use the words "worth it" kindly and SHALL NOT use "wasted" or "bad" about a purchase.
9. THE System SHALL show accounts only as "••" and two characters.
10. WHILE the viewport is from 320px to 430px wide, THE System SHALL fill the width with 20px side margins and no sideways scrolling, and WHILE it is wider, SHALL show the phone layout as a centered 430px column.

### Requirement 19: Test without Plaid

**User Story:** As a developer, I want every Plaid case tested without keys, so that the tests run anywhere and never touch a real bank.

#### Acceptance Criteria

1. THE System SHALL provide a Plaid_Stand_In for the Server's Plaid calls and another for the browser's Plaid_Window.
2. WHEN `npm test` runs, THE System SHALL run every automated test without Plaid keys, without reading `.env`, and without a network call to Plaid.
3. IF a test would call Plaid's network address, THEN THE System SHALL fail that test with a clear message.
4. THE Plaid_Stand_In SHALL be able to play each of these: success, closed early, an error when the window closes, a link token that fails, an exchange that fails, a bank that is not ready for N checks, a bank with no purchases, a bank with only old purchases, a sync that fails partway, a sync that changes while paging, a pending purchase that posts with a new identifier, a repeated public token, removal that fails, and removal of an Item that is already gone.
5. THE System SHALL include tests for each Problem_Screen's trigger, words, buttons and focus, and a test that no screen ever shows raw error text.
6. THE System SHALL include a test that retrying every Problem_Screen's "Try again" creates no duplicate purchase and changes no saved Rating.

### Requirement 20: Run with a per-visitor choice of Source, and hand off to the review spec

**User Story:** As the owner, I want the app to run from a fresh clone and the Source chosen inside the app, so that a visitor, not a setting, decides where purchases come from.

#### Acceptance Criteria

1. THE Server SHALL read `DATA_SOURCE` as a limit on the whole server: `sample` or not set means Bank_Available is false, and `plaid` means Bank_Available is true.
2. WHERE `DATA_SOURCE` is `plaid`, THE System SHALL let each visitor choose Sample or Bank inside the app.
3. IF `DATA_SOURCE` is set to a value other than `sample` or `plaid`, THEN THE Server SHALL refuse to start and print a message naming the value and the supported ones, with no secret in it.
4. WHEN `npm start` runs in a fresh clone with no `.env`, THE System SHALL work from the Sample_Data with no keys.
5. THE Server SHALL answer `/api/config` with only `{ "bankAvailable": boolean }`.
6. THE Server SHALL answer `/api/purchases` from the Source of the Visitor_Session, in the same `{ "purchases": [...] }` shape for both Sources.
7. THE System SHALL show the empty-state dashboard of Requirement 6 in place of the review-and-dashboard spec's message alone.
8. THE System SHALL treat a purchase with an empty `account` as valid in the review screens.
9. THE System SHALL treat the answer "no Source is chosen" from `/api/purchases` as a trigger for Requirement 12, criterion 17 or 18, and not as the review-and-dashboard spec's load failure.
10. THE System SHALL keep every other review-and-dashboard behavior unchanged.
