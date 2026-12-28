# Requirements Document

## Introduction

Onboarding is the second part of the journey. People choose the kinds of spending they want to look at (screen 2.1), then what feels the most rewarding to them (screen 2.2). Both are grids of tiles. Together with the first Plaid screen (3.1) they make the three setup steps.

This spec covers screens 2.1 and 2.2 in `design-reference/screens.md`. They replace the live screens numbered 05 (values) and 06 (spending types), which today ask in the opposite order, limit values to five, and offer 13 spending types. The words, sizes and timing are in `screens.md`, and every animation with its length and curve is in `design-reference/animations.md`. The key requirements and edge cases come from `design-reference/requirements-and-edge-cases.md`.

It builds on the Foundations spec (`.kiro/specs/foundations/`), the design-system spec (`.kiro/specs/00-design-system/`) and the Welcome spec (`.kiro/specs/01-welcome-and-introduction/`). The shared rules for tokens, layout, buttons, focus, keyboard, motion and reduced motion are in the design-system spec, and this spec points to them. The choice tile, the menu row and the progress bar are design-system parts, so this spec only assembles them and wires in the picks. Which screen the app opens on is Foundations Requirement 9. This spec states only its own entry and exit.

Entry: screen 2.1 opens from "Let’s go" or Skip on the introduction.
Exit: screen 3.1 (Connect with Plaid) from Next on 2.2. If a person leaves before that, the experience starts over (Requirement 10.6).

Not in this spec: changing the answers later from the dashboard (Requirement 6, benched as future scope), what the answers on 2.2 do to the worth-it rate (`screens.md` says to save them and show them on the dashboard, and nothing more), the Settings sheet itself (Dashboard), mapping Plaid categories to the new spending types (Connect with Plaid, handoffs row 30), and the shared choice tile, menu row and progress bar (design-system spec).

## Glossary

- **System**: The Worth It app, including its screens.
- **Spending_Screen**: Screen 2.1, "Choose spending types".
- **Rewards_Screen**: Screen 2.2, "What feels rewarding".
- **Onboarding_Screens**: The Spending_Screen and the Rewards_Screen.
- **Spending_Type**: One of the 24 kinds of spending shown on the Spending_Screen. It is also a category in the app's category list.
- **Default_Types**: The first 12 Spending_Types in order: Dining out, Fast food, Coffee, Going out, Shopping, Clothes, Electronics, Books, Games, Rides, Subscriptions, and Gifts and giving.
- **Reward**: One of the 12 choices shown on the Rewards_Screen: Home, Good food, Getting around, Health, Entertainment, Technology, Travel, Style, Learning, Friends and family, Giving and Savings.
- **Tile**: The 66px choice tile from design-system Requirement 10.10. One Tile shows one Spending_Type or one Reward.
- **Pick**: A Tile that is chosen. A Tile is picked or unpicked.
- **Setup_Record**: What the browser keeps about where a person is in the journey, as defined in the Foundations spec. It holds the Spending_Type picks and the Reward picks.
- **Setup_Mode**: The Onboarding_Screens as shown during first-time setup, with the progress bar.
- **Edit_Mode**: Future scope (Requirement 6). The Onboarding_Screens as opened from the Settings sheet on the dashboard, with no progress bar and a "Done" button.
- **Draft**: Future scope (Requirement 6). The picks a person has changed in Edit_Mode and not yet saved.
- **Finished**: Onboarding is finished when a person activates "Next" on the Rewards_Screen with at least one Tile picked.
- **Pick_Message**: The words "Pick at least one to keep going".
- **Reduced_Motion**: The person's operating system setting to reduce motion.

## Requirements

### Requirement 1: Choose spending types on screen 2.1

**User Story:** As a new person, I want to say which of my spending feels like a choice, so that I only review the purchases that matter to me.

#### Acceptance Criteria

1. THE System SHALL show the Spending_Screen with the heading "Which of these feel like a choice?" and the supporting text "This is your discretionary spending: things you buy by choice. We picked the usual ones, so add or remove any you like."
2. THE System SHALL show exactly 24 Tiles on the Spending_Screen, in this order: Dining out, Fast food, Coffee, Going out, Shopping, Clothes, Electronics, Books, Games, Rides, Subscriptions, Gifts and giving, Home goods, Personal care, Fitness, Pets, Health, Travel, Groceries, Housing, Utilities, Gas and parking, Transit, Everything else.
3. THE System SHALL NOT show a "No category" Tile on the Spending_Screen.
4. WHEN the Spending_Screen opens in Setup_Mode and the Setup_Record holds no Spending_Type picks, THE System SHALL show the Default_Types as picked and the other 12 Tiles as unpicked.
5. WHEN the Spending_Screen opens in Setup_Mode and the Setup_Record holds Spending_Type picks, THE System SHALL show exactly those Tiles as picked.
6. THE System SHALL let a person add or remove any Spending_Type, including each of the Default_Types.
7. THE System SHALL give each Spending_Type its own id, name, color token, icon and shape, so that all 24 Spending_Types can be drawn and each can be saved in the Setup_Record.

*Carried from: `screens.md` 2.1 and old screen 06. Changed from 13 types, with a different first-time state, to 24 types with the usual 12 picked.*

### Requirement 2: Choose what feels rewarding on screen 2.2

**User Story:** As a new person, I want to say what feels the most rewarding to spend on, so that the app can learn what matters to me.

#### Acceptance Criteria

1. THE System SHALL show the Rewards_Screen with the heading "What feels the most rewarding?" and the supporting text "Pick anything you’re glad to spend on."
2. THE System SHALL show exactly 12 Tiles on the Rewards_Screen, in this order: Home, Good food, Getting around, Health, Entertainment, Technology, Travel, Style, Learning, Friends and family, Giving, Savings.
3. WHEN the Rewards_Screen opens in Setup_Mode and the Setup_Record holds no Reward picks, THE System SHALL show every Tile as unpicked.
4. WHEN the Rewards_Screen opens and the Setup_Record holds Reward picks, THE System SHALL show exactly those Tiles as picked.
5. THE System SHALL draw the Rewards_Screen's Tiles with the same look, picked state and sizes as the Spending_Screen's Tiles.
6. THE System SHALL save the Reward picks with the setup answers, and SHALL NOT calculate or show anything from them on the Rewards_Screen.

*Carried from: `screens.md` 2.2 and old screen 05. Changed from "pick up to five" to no limit. The picture shows three picked as an example, not as a starting state.*

### Requirement 3: Pick and unpick tiles, with no limit

**User Story:** As a person choosing, I want to tap any tile on or off as often as I like, so that I can say exactly what I mean.

#### Acceptance Criteria

1. WHEN a person activates an unpicked Tile, THE System SHALL make it picked.
2. WHEN a person activates a picked Tile, THE System SHALL make it unpicked.
3. THE System SHALL set no maximum number of picks on either Onboarding_Screen, SHALL keep every Tile enabled whatever number is picked, and SHALL NOT fade or disable any Tile.
4. THE System SHALL keep each id in the picks at most once.
5. WHILE a Tile is picked, THE System SHALL draw it white with a 2.5px `ink` outline, a 24px `ink` check with a 2px white ring on its top right corner, and set `aria-pressed` to true.
6. WHILE a Tile is picked, THE System SHALL draw it grown by 3%.
7. WHILE a Tile is unpicked, THE System SHALL draw it with the 1.5px `line-tile` outline, no check and `aria-pressed` set to false.

*Carried from: `screens.md` 2.1 "States" and 2.2 "States"; design-system Requirement 10.10. Criteria 3 and 4 are new wording of "There is no limit on picks, so nothing fades".*

### Requirement 4: Stay put when nothing is picked

**User Story:** As a person who tapped Next too soon, I want to be told what to do, so that I'm never stuck or sent on with nothing.

#### Acceptance Criteria

1. WHEN a person activates the main button on an Onboarding_Screen with no Tile picked, THE System SHALL stay on that screen.
2. WHEN a person activates the main button on an Onboarding_Screen with no Tile picked, THE System SHALL show the Pick_Message above the button and announce it as an alert.
3. THE System SHALL keep the main button enabled while no Tile is picked, so that the button can show the Pick_Message.
4. WHEN a person picks a Tile while the Pick_Message is shown, THE System SHALL remove the Pick_Message.
5. WHILE at least one Reward is picked, THE System SHALL show a line above the button on the Rewards_Screen that says "N picked", where N is the number picked, and SHALL announce a change in it politely.
6. WHILE no Reward is picked and the Pick_Message is not shown, THE System SHALL show the line "Pick as many as you like" above the button on the Rewards_Screen.
7. WHILE the Pick_Message is shown on the Rewards_Screen, THE System SHALL show it in place of the line in criteria 5 and 6.
8. *Benched with Requirement 6.* THE System SHALL follow criteria 1 to 4 in Edit_Mode too, so that "Done" with nothing picked stays on the screen.

*Carried from: `screens.md` 2.1 "Button" and 2.2 "Button" and "States"; Onboarding edge case "Nothing is picked". The spoken alert is the one the edge case asks for.*

### Requirement 5: Walk the three setup steps

**User Story:** As a new person, I want to see how far through setup I am and to move forward and back freely, so that I'm never lost.

#### Acceptance Criteria

1. WHILE an Onboarding_Screen is shown in Setup_Mode, THE System SHALL show the progress bar in the menu row after Back, with three steps, and SHALL NOT show a step tag above the heading.
2. WHILE the Spending_Screen is shown in Setup_Mode, THE System SHALL show step 1 of 3 as current, with the words "1 of 3", and speak it as "Step 1 of 3".
3. WHILE the Rewards_Screen is shown in Setup_Mode, THE System SHALL show step 2 of 3 as current, with the words "2 of 3", and speak it as "Step 2 of 3".
4. WHEN a person activates "Next" on the Spending_Screen with at least one Tile picked, THE System SHALL show the Rewards_Screen.
5. WHEN a person activates "Next" on the Rewards_Screen with at least one Tile picked, THE System SHALL show screen 3.1.
6. WHEN a person activates Back on the Spending_Screen in Setup_Mode, THE System SHALL show screen 1.3.
7. WHEN a person activates Back on the Rewards_Screen in Setup_Mode, THE System SHALL show the Spending_Screen.
8. WHEN a person activates Back in Setup_Mode, THE System SHALL keep every pick made so far, with or without any Tile picked.
9. THE System SHALL keep the order Spending_Screen, then Rewards_Screen, so that connecting is the third step.

*Carried from: `screens.md` section 2 and screens 2.1 and 2.2; getting-started R4. Changed from the old order, which asked values first. Handoffs row 25 (replace each step tag) is picked up here for 2.1 and 2.2.*

### Requirement 6: Benched as future scope

**User Story:** As the owner, I want changing answers from the dashboard left out of this version, so that every person goes through setup in full.

Changing the answers later from the dashboard is benched as future scope by the owner. The full requirement is kept under "Future scope" at the end of this document, with its number, so it can come back unchanged.

#### Acceptance Criteria

1. THE System SHALL NOT open the Spending_Screen or the Rewards_Screen from the dashboard in this version.

### Requirement 7: Keep the button in view when the list is long

**User Story:** As a person on a small phone, I want the list to scroll while the button stays put, so that I can always move on.

#### Acceptance Criteria

1. THE System SHALL lay each Onboarding_Screen out in this order: menu row, heading, supporting text, the list of Tiles, and the main button, using the shared layout from design-system Requirement 4.
2. THE System SHALL show the Tiles in two columns, each 66px tall, with a 14px label.
3. WHEN the list of Tiles is longer than the space the screen leaves for it, THE System SHALL scroll the list alone, and SHALL keep the menu row, heading, supporting text and main button in view.
4. WHILE the list can scroll, THE System SHALL fade its last 28px to show there is more.
5. THE System SHALL NOT clip a picked Tile’s check, outline, growth or shadow at the edge of the list.
6. WHILE the viewport is from 320px to 430px wide, THE System SHALL show every Tile’s full name, wrapping it onto a second line where it needs to, and SHALL NOT scroll the page sideways.
7. THE System SHALL leave 40px under the main button, as design-system Requirement 4.4 says.

*Carried from: `screens.md` 2.1 "Sizes" and "Color"; Onboarding edge case "The list is longer than the screen"; design-system Requirements 4.4, 4.7 and 4.9.*

### Requirement 8: Never rely on color alone

**User Story:** As someone who can't tell colors apart, I want each tile to say what it is in words and a picture, so that I can choose with confidence.

#### Acceptance Criteria

1. THE System SHALL show every Tile with a name, an icon and a shape, so that color is never the only clue to what it is.
2. THE System SHALL show a picked state with an outline and a check as well as a change of fill, so that color is never the only clue to what is picked.
3. THE System SHALL draw each Spending_Type’s shape in that category’s own color token, and no Spending_Type SHALL use gray.
4. THE System SHALL give every Tile’s text a contrast ratio of at least 4.5 to 1 against its background, picked and unpicked.
5. THE System SHALL add the 11 new Spending_Types (Fast food, Clothes, Electronics, Books, Games, Gifts and giving, Home goods, Personal care, Fitness, Pets, and Gas and parking) to the app’s category list, each with an id that matches its `--category-<id>` token, a display name, an icon and a shape.
6. THE System SHALL NOT change any existing category’s id, name or color when it adds the new ones.

*Carried from: Onboarding key requirement "Every type has a name and an icon"; steering "Always" 4 and 6; `screens.md` 2.1 "Color" and "New types". The ids follow the existing pattern (`dining`, `going-out`) and the tokens in `design-reference/tokens.css`.*

### Requirement 9: Move only when it helps

**User Story:** As a person arriving from the introduction, I want the screen to open smoothly, and as someone who prefers less motion, I want it still.

#### Acceptance Criteria

1. WHEN the Spending_Screen opens after the Launch from screen 1.3, THE System SHALL open it from the center in a circle (`circle-reveal`), and SHALL raise its Tiles in turn (`tile-rise`), with the lengths, delays and curves in `design-reference/animations.md`.
2. WHEN the Spending_Screen opens by Skip or by Back from the Rewards_Screen, THE System SHALL show it with its Tiles in place and neither `circle-reveal` nor `tile-rise`.
3. WHEN a Tile becomes picked or unpicked, THE System SHALL change its size with a 0.35s transition on `transform` only, using the curve in `animations.md`.
4. WHERE Reduced_Motion is on, THE System SHALL show each Onboarding_Screen in its finished state straight away, with no circle, no rising Tiles and no growth transition, and SHALL still show a picked Tile with its outline, check and size.
5. THE System SHALL follow the motion rules in design-system Requirement 8: only `transform` and `opacity` change, and the one `clip-path` circle is `circle-reveal`.
6. THE System SHALL include the Onboarding_Screens’ animations in the design-system motion test (Requirement 8.7), and SHALL include a test for each that checks the name, length, delay and curve against `animations.md`.

*Carried from: `design-reference/animations.md` section 2; Welcome Requirements 2.3, 3.5 and 6.3 (Skip and reduced motion go straight to 2.1). Criteria 2 and 4 say how "only when coming from 1.3" is tested.*

### Requirement 10: Keep the ids and the saved fields right, and start over when left

**User Story:** As someone who leaves onboarding halfway, I want the experience to start over when I come back, so that I begin from a clear start.

#### Acceptance Criteria

1. THE System SHALL identify the Onboarding_Screens as "2.1" and "2.2", and SHALL NOT use the ids "05" and "06" anywhere in the app.
2. WHEN an Onboarding_Screen saves picks, THE System SHALL change only the `spendingTypes` and `values` fields of the Setup_Record.
3. THE System SHALL accept any number of Reward picks from 0 to 12 in the Setup_Record, and SHALL NOT limit them to five.
4. THE System SHALL keep loading a Setup_Record saved before this change, with up to five values and the original 13 spending-type ids.
5. THE System SHALL NOT show a text field, SHALL NOT ask for personal details, SHALL NOT call Plaid and SHALL NOT request purchases on an Onboarding_Screen.
6. WHEN the app opens and the Setup_Record shows onboarding is not Finished, THE System SHALL start the experience over: it SHALL clear the intro-finished flag, the Spending_Type picks and the Reward picks, SHALL keep Motion_Paused, and SHALL show screen 1.1. This covers a person who closed, reloaded or left the page partway through.
7. THE System SHALL write picks to the Setup_Record only when a person activates "Next" with at least one Tile picked, so that the record shows onboarding as Finished only after "Next" on the Rewards_Screen. Until then, THE System SHALL hold the picks for the visit only, so that Back still keeps them (Requirement 5.8).
8. WHEN the app starts over, whether by the load check in criterion 6 or by "Delete everything" resetting the app without reloading the page, THE System SHALL clear the picks it holds for the visit and the one-time arrival flag, so that no earlier pick or opening motion returns on the next run through onboarding.

*Changed by the owner. Criteria 1 to 5 are the old 10.1, 10.3, 10.4, 10.5 and 10.9, renumbered. The old 10.2 (save each pick straight away), 10.6 and 10.7 (reopen on the first unfinished screen) and 10.8 (defaults again after going back) are removed. Criteria 6 and 7 are new. Criterion 6 follows the owner's answer to open question 8, and matches the Welcome spec's Start over (Welcome Requirement 8.6). The check runs when the app opens, which is more reliable than catching the moment someone closes the tab. Criterion 7 makes "not Finished" readable from the record without a new field. It changes Foundations Requirement 9.2.2 ("the first Onboarding screen whose pick is not complete"), which is listed in the handoffs.*

### Requirement 11: Work with keyboard and screen reader

**User Story:** As someone who uses a keyboard or a screen reader, I want to choose tiles and move on without a pointer, so that setup works for me.

#### Acceptance Criteria

1. THE System SHALL meet design-system Requirements 3, 6 and 7 on each Onboarding_Screen: contrast, button sizes and labels, the focus ring, keyboard use, and focus moving to the heading when a screen opens.
2. THE System SHALL let a person reach every Tile in reading order and activate it with Enter or Space.
3. THE System SHALL give each Tile its name as its spoken label, and SHALL speak whether it is picked through `aria-pressed`.
4. THE System SHALL hide each Tile’s shape and icon from screen readers.
5. THE System SHALL keep the order of menu row, heading, supporting text, list, message line and main button in the page, so that reading order matches the picture.
6. THE System SHALL give Back a spoken label.
7. THE System SHALL include a test per Onboarding_Screen that checks focus lands on the heading, every action works from the keyboard, and every control has a spoken label.

*Carried from: Welcome Requirement 9; design-system Requirements 3, 6, 7 and 10.10. No swipe or drag exists on these screens, so design-system Requirement 9 does not apply.*

### Requirement 12: Look the same as the reference screens

**User Story:** As the owner, I want each built onboarding screen to look like its reference picture, so that what people see is what was designed.

#### Acceptance Criteria

1. THE System SHALL build the look of each Onboarding_Screen from its reference page, `design-reference/screens/2.1-onboarding-choose-spending-types.html` and `2.2-onboarding-what-feels-rewarding.html`, copying its layout, sizes, positions, colors, icons and drawings. The matching `.png` is the picture it must look like.
2. THE System SHALL build each Onboarding_Screen from the design-system parts (`MenuRow`, `ProgressBar`, `IconButton`, `PrimaryButton` and the choice tile) and tokens, and SHALL NOT restyle those parts for onboarding. Where a reference page writes a raw value that a token already holds, THE System SHALL use the token.
3. THE System SHALL draw on the Rewards_Screen the icons for Entertainment, Technology, Friends and family, Savings and the rest from the reference page’s icon sprite, and on the Spending_Screen the icons for all 24 Spending_Types from its sprite, each on a 24px grid.
4. THE System SHALL show the Spending_Screen’s first-time state, with the Default_Types picked, as the 2.1 picture does.
5. THE System SHALL include a visual check for each Onboarding_Screen that compares the built screen’s finished state with its reference page at 390 by 844 pixels, with the picks the picture shows, and fails when they differ by more than the agreed tolerance.
6. THE System SHALL run the visual checks as part of the spec’s checkpoint, and SHALL report each screen’s result.

*New, in line with Welcome Requirement 10. The 2.2 picture shows Good food, Entertainment and Learning picked, so the check sets those picks first.*

## Open questions

1. **Resolved: Back label.** Keep the reference pages' label "Back" on both screens and in Edit_Mode. The owner chose this.
2. **Resolved: one raw color.** The 2.2 page draws the Learning Tile’s shape in `#B9A8FF`. The owner chose a new token for it: `--reward-learning`, added to the Tokens_File with a comment. The 2.1 page’s `#826BE9` for Housing equals `--category-housing`, so that one uses the existing token.
3. **Resolved: new types and Plaid.** The 11 new Spending_Types need Plaid categories mapped to them (the table in `screens.md` 2.1). That mapping, the category check in the masking gate and the sample data belong to Connect with Plaid and Foundations (handoffs row 30). This spec only adds the ids, names, tokens, icons and shapes (Requirement 8.5). Until the mapping exists, picking a new type will match no purchase. The owner confirmed this order.
4. **Resolved: visual check.** Requirement 12.5 reuses the method chosen for Welcome: headless Chrome at 390 by 844, reduced motion on, and a 2% tolerance, run as `npm run visual`. The owner confirmed it applies here.
5. **Resolved: Back in Edit_Mode.** Back discards the Draft and Done saves it (Requirement 6). The owner chose this.
6. **Resolved: what the Reward answers do.** Nothing yet. `screens.md` says to save them and not to calculate or show anything from them (Requirement 2.6). The dashboard shows them in "Your values".
7. **Handoffs.** Items for other specs are listed in `.kiro/specs/handoffs.md`.
8. **Resolved: what "start over" means** (Requirement 10.6). The app opens on screen 1.1, the picks and the intro-finished flag are cleared from the record, and the pause choice is kept, as the Welcome spec's Start over does. The app checks this when it opens: if the intro is finished but onboarding isn't, it resets. The owner accepted the recommended option.
9. **Handoff: Foundations Requirement 9.2.2.** It sends a returning person to the first Onboarding screen whose pick is not complete. Requirement 10.6 replaces that with a start over, so Foundations needs a matching change (handoffs row 31). This spec changes `startScreen` in `src/setup/route.ts` itself, because it already owns the onboarding part of that function.
10. **Handoff: the Settings sheet's edit rows.** With Requirement 6 benched, nothing opens 2.1 or 2.2 from the dashboard. This spec removes the edit wiring in `App.tsx` and hides the Settings sheet's rows for spending types and values until Requirement 6 comes back (handoffs row 32), so no row opens a screen that no longer exists.

## Future scope

Benched by the owner, to keep the first version small, to make sure every person goes through setup in full, and because picks saved halfway through could leave someone in a confusing state, so a clean start is safer. Not built in this spec. Requirement 4.8 is benched with it, and Edit_Mode and Draft in the glossary only apply here.

#### Future scope, Requirement 6: Change the answers later from the dashboard

**User Story:** As a returning person, I want to change my answers from the dashboard, so that what I told the app stays true.

#### Acceptance Criteria

1. WHEN the Settings sheet opens the Spending_Screen or the Rewards_Screen, THE System SHALL show it in Edit_Mode, with the saved picks already chosen.
2. WHILE an Onboarding_Screen is shown in Edit_Mode, THE System SHALL show no progress bar, and SHALL give the main button the label "Done".
3. WHILE an Onboarding_Screen is shown in Edit_Mode, THE System SHALL hold every change as a Draft and SHALL NOT change the Setup_Record until "Done" is activated with at least one Tile picked.
4. WHEN a person activates "Done" in Edit_Mode with at least one Tile picked, THE System SHALL save the Draft to the Setup_Record and show the dashboard.
5. WHEN a person activates Back in Edit_Mode, THE System SHALL drop the Draft, leave the Setup_Record as it was, and show the dashboard.
6. WHEN the Spending_Screen saves new picks in Edit_Mode, THE System SHALL leave every saved rating and every saved review id untouched.
7. WHEN the Spending_Screen saves new picks in Edit_Mode before the first review has started, THE System SHALL start the first review if an eligible purchase now exists under the new picks.
8. THE System SHALL show the same words, Tiles and picked look in Edit_Mode as in Setup_Mode.

*Carried from: `screens.md` 2.1 "Button" ("opens from the dashboard") and 5.5 "Rows"; `src/setup/settings.ts` `applySpendingTypes`. Criteria 3 to 5 follow the owner's answer: Back discards and Done saves. The Settings sheet and its rows belong to the Dashboard spec.*
