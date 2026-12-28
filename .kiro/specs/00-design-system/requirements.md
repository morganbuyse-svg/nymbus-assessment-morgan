# Requirements Document

## Introduction

The design system holds the rules for how every screen looks and behaves, so each journey spec can point here instead of repeating them: tokens, layout, buttons and focus, motion, color and contrast, how numbers and money are shown, and the tone of the words. The standing rules are in `.kiro/steering/design-system.md`. The values are in `design-reference/tokens.css`. This spec turns those rules into things that can be checked.

It covers how things look and how controls behave. It does not cover what a number means, such as how a total adds up or when a rate shows. Those rules belong to Reviews and the Dashboard.

Most of it is carried over from the archived specs (`getting-started` R14 and R18, `review-and-dashboard` R14 and R18) and from the steering file. Each requirement ends with a "Carried from" line.

The design system also builds every part shown on the design reference's component pages (`design-reference/system/buttons.html` and `components.html`) as a component that takes props and holds no data logic. Journey specs assemble screens from these parts and wire in data and flow. The pages were made from the final screens and are the source for each part's look, sizes and states.

Not in this spec: any screen's own words, pictures and flow, the drawings and confetti that belong to one screen, the masking rules (Foundations), what a part's data means (Reviews and the Dashboard), and the Plaid window, which is never restyled (Connect with Plaid).

## Glossary

- **System**: The Worth It app, including its screens.
- **Tokens_File**: `design-reference/tokens.css`, the one place values are written down.
- **Token**: A named value in the Tokens_File, such as `--ink`, `--radius-22` or `--time-enter`.
- **Screen**: Any full screen or sheet in the app.
- **Phone_Frame**: The plain phone, drawn by `src/ui/PhoneFrame.tsx`, that holds the app in an iframe on an iPad or a desktop.
- **Picture_Screen**: A Screen that has a picture across the top, with the menu row over it.
- **Menu_Row**: The 56px row at the top of every Screen. Back is on the left. Close, skip, pause or manage are on the right.
- **Control**: Anything a person can tap, press or focus: buttons, tiles, rows, switches and links.
- **Reduced_Motion**: The person's operating system setting to reduce motion.
- **Finished_Picture**: A Screen's picture in its final state, with no animation playing.
- **Reference_Pages**: `design-reference/system/buttons.html` and `design-reference/system/components.html`.
- **Part**: A component shown on the Reference_Pages, built once and reused.
- **Source_Code**: The non-test files under `src/`, including CSS, TypeScript and TSX, and the two files the app imports from the design reference: `design-reference/motion.css` and `design-reference/helpers.js`. The Tokens_File is not Source_Code.

## Requirements

### Requirement 1: Use tokens, never one-off values

**User Story:** As the owner, I want every color, type size, spacing, corner, shadow and motion value to come from one file, so that the look stays consistent and is easy to change.

#### Acceptance Criteria

1. THE System SHALL take every color, type style, spacing, corner radius, shadow and motion length or curve from a Token.
2. THE System SHALL NOT write a color literal (hex, `rgb()`, `rgba()` or `hsl()`) in Source_Code, except inside the Tokens_File.
3. THE System SHALL NOT write a `box-shadow` or `drop-shadow` literal in Source_Code, except inside the Tokens_File.
4. THE System SHALL include a test that scans all Source_Code for the literals in criteria 2 and 3 and fails with the file and line, ignoring only the named exception in criterion 8.
5. THE System SHALL add a Token named `--menu-button-tint` for the round menu-button tint (`ink` at 8%) used on Picture_Screens, and SHALL use it wherever that tint is drawn.
6. WHEN a design needs a value that has no Token, THE System SHALL add a Token to the Tokens_File first, with a comment saying what it is for, and SHALL NOT invent a value in a screen.
7. THE System SHALL keep the Tokens_File free of values that no screen uses, except Tokens marked "not used now", which every check SHALL ignore. `--raise-counter`, `--gloss-edge` and `--raise-picked` are deprecated this way: the final designs do not use them, but three style rules in `src/` still do (`dashboard.css`, `ui.css` and `setup-screen06.css`).
8. THE System SHALL allow one named exception to criterion 2: color used only for transparency inside a `mask`, `-webkit-mask`, `mask-image` or `-webkit-mask-image` declaration, such as the fade at the bottom of a scrolling list or the shape mask that is a data URL. It shows no color.
9. THE System SHALL replace every color literal that Source_Code has today. It SHALL add a Token for each pattern used more than once, such as the white gloss gradient, the white glass fill, and the `ink` shadows. It SHALL map each one-off value to an existing Token where one matches, and SHALL add a Token only where none does.
10. THE System SHALL list the exact mapping, file by file, in the design, before the replacement is built.

*Carried from: steering rule 1; archived adversarial-review-fixes 2.17 (B9), which tested two files only. Criteria 2 to 5 widen it to all Source_Code, because `rgb(` values appear in `src/ui/color.ts`, `src/screens/setup/intro.css`, `src/styles/review.css`, `import-screens.css`, `nice-job.css`, `gauge.css`, `ui.css` and `problem-screen.css`.*

### Requirement 2: Never use red, and keep the ratings kind

**User Story:** As someone rating my purchases, I want "not worth it" to feel neutral, so that I never feel scolded.

#### Acceptance Criteria

1. THE System SHALL NOT use red for any rating, status or error.
2. THE System SHALL show "worth it" with the `--worth-it` colors and "not worth it" with the lavender `--not-worth-it` colors, and SHALL always pair them with a label or icon.
3. THE System SHALL include a test that fails if a rating color is red, using the hue of each rating Token.

*Carried from: steering rules 4 and 5; getting-started R18.7; review-and-dashboard R14; `src/a11y/colors.test.ts`.*

### Requirement 3: Keep text readable in every state

**User Story:** As someone with low vision, I want text I can read on every background and in every state, so that nothing is hard to see.

#### Acceptance Criteria

1. THE System SHALL give text a contrast ratio of at least 4.5 to 1 against its background, in the default, hover, focus, pressed, disabled and picked states.
2. THE System SHALL use white text only on the category colors the Tokens_File marks for white text, and `ink` text on the rest.
3. THE System SHALL include a test that reads the Tokens_File and checks every text and background pair the screens use, with no pair allowed below 4.5 to 1.
4. THE System SHALL NOT use color alone to show a picked state, a rating, a category or a step's status. It SHALL pair color with an icon, a label, an outline or a number.

*Carried from: steering rules 4 and 6; getting-started R18.5; `src/a11y/colors.test.ts` and `dining-contrast.test.ts`. The dining color was lightened to reach 4.5 to 1 (archived adversarial-review-fixes 2.15).*

### Requirement 4: Lay every screen out the same way

**User Story:** As a person using the app, I want every screen to feel familiar, so that I always know where to look.

#### Acceptance Criteria

1. THE System SHALL build every Screen for a 390 x 844 phone first, with 20px side margins.
2. THE System SHALL build every Screen and sheet in this order: the Menu_Row (56px tall), which holds the progress bar where a Screen has steps, then the heading, then supporting text if needed. The Menu_Row SHALL keep its space when it is empty.
3. THE System SHALL use one screen heading size, `heading-1`, on every Screen.
4. THE System SHALL leave 24px between a picture and the text below it, and 40px under the last button.
5. THE System SHALL set these spacings once, in the shared layout, and SHALL NOT set them Screen by Screen.
6. THE System SHALL give pictures one of three heights: `picture-full` (4.1, 4.2, 4.6, 6.4, 6.5, 6.6), `picture-xl` (1.1, 1.2, 1.3) or `picture-standard` (every problem screen). Every Screen in a group SHALL use the same one, and all but `picture-full` SHALL have `radius-36` bottom corners.
7. WHILE the viewport is from 320px to 430px wide, THE System SHALL fill the width with the 20px margins and no sideways scrolling.
8. WHILE the viewport is wider than 430px and the Phone_Frame is not shown, THE System SHALL show the phone layout as a column 430px wide, centered on the page.
9. WHEN a list is longer than the Screen, THE System SHALL keep its main button in view.
10. THE System SHALL make every page white. Color comes from category shapes, cards and the lime. The big moments and the problem screens use `light-purple`, and no Screen SHALL be a full violet, pink or green.
11. WHILE the window is at least 700px wide and at least 600px tall, and the page is not already inside a frame, THE System SHALL show the app in a Phone_Frame: the real app in a same-origin iframe 390 by 844px with a title for screen readers, inside a plain phone with no logos, centered on a flat neutral background (`--phone-backdrop`). THE app copy inside the frame SHALL carry the class `in-phone-frame` on its html element, and `.menu-row`, `.load-state__menu-row` and `.details-top__menu` SHALL then be 68px tall with 12px of top padding, so the top buttons do not sit against the phone's edge. Phones SHALL keep the 56px rows they have. THE System SHALL shrink the whole phone, and never enlarge it, so its bottom is never cut off in a shorter window. This covers an iPad mini held upright and desktops, and leaves out phones, including a phone turned sideways.
12. THE System SHALL NOT show the Phone_Frame on a phone, on a phone turned sideways, or inside the frame itself, and SHALL include a test of each case.
13. WHILE the Dashboard shows the Values_Section, THE System SHALL remove the 40px bottom padding of the app column, so the purple runs to the very bottom with no white strip. Every other Screen SHALL keep the 40px.

*Carried from: steering "Layout" and the opening paragraphs; getting-started R18.10; review-and-dashboard R18; Onboarding edge case (button stays in view). Changed from my first draft: no tag, three picture heights.*

### Requirement 5: Put the menu row and progress in the same place

**User Story:** As a person moving between screens, I want Back, Skip and the progress in the same place every time, so that I never hunt for them.

#### Acceptance Criteria

1. THE System SHALL put Back on the left of the Menu_Row, and Close, Skip, Pause or Manage on the right.
2. WHILE a Screen is a Picture_Screen, THE System SHALL put the Menu_Row over the picture, and the heading below it. THE System SHALL draw the round buttons with the `--menu-button-tint` Token on `light-purple`, and with a white-at-55% Token on a bright color.
3. THE System SHALL NOT show a step tag, such as "Step 1 of 3" or "1 of 5", above a heading. Progress belongs in the Menu_Row. This does not apply to the category tag on a review card.
4. WHERE a Screen has steps, THE System SHALL show a progress bar in the Menu_Row after Back, 8px tall, `ink` on `track`. Setup and the first review SHALL have one bar for each step, 6px apart. In setup, finished and current steps SHALL be full `ink`. In reviews, finished steps SHALL be full `ink` and the current step SHALL be half full. Later reviews SHALL have one continuous bar.
5. THE System SHALL always show words with a progress bar, such as "1 of 3", and SHALL speak it as "Step 1 of 3" for setup.
6. WHERE a Screen shows a position, such as "1 of 5" or a month with a count, THE System SHALL speak it. THE System SHALL NOT add a spoken-only position to a Screen that shows none, such as the three welcome screens.

*Carried from: steering "Layout", "Progress bar" and "On a picture"; `design-reference/screens.md`. The tint is the change decided in the Welcome spec. The white-at-55% value is the one repeated in three source files today.*

### Requirement 6: Make buttons consistent

**User Story:** As a person using the app, I want buttons to look and act the same on every screen, so that I can trust them.

#### Acceptance Criteria

1. THE System SHALL show one primary button at most on each Screen: full width, at least 54px tall, `radius-full`, `ink` with white text, and four words at most.
2. THE System SHALL make secondary buttons at least 50px tall, `radius-full`, with a 1.5px `line-strong` outline and four words at most. On a bright card, the outline and text SHALL be `ink`.
3. THE System SHALL make tertiary buttons underlined 15px text, at least 44px tall, with 16px (`space-16`) between them and the button above.
   1. THE System SHALL make quiet pills (Leave out, Done and Skip) at least 44px tall, `radius-full`, `fill`, 15px, weight 600.
   2. THE System SHALL make the one large secondary button ("Update my values") 54px tall, 20px bold, with a 2px `ink` edge.
4. THE System SHALL make icon buttons 44 x 44px with a 20px icon and a spoken label.
5. THE System SHALL give every button the states default, hover, focus, pressed and disabled.
6. THE System SHALL give primary and secondary buttons a loading state that changes the label and sets `aria-busy`.
7. THE System SHALL give every Control a spoken label, and a tap target of at least 44px at every supported width.
8. THE System SHALL include a test that counts the whitespace-separated words in every primary and secondary button label and fails if any has more than four. Tertiary buttons, quiet pills and the large secondary button are not counted.

*Carried from: steering "Buttons"; getting-started R18.1 and R18.2; review-and-dashboard R18.3.*

### Requirement 7: Make focus and keyboard work everywhere

**User Story:** As someone who uses a keyboard or a screen reader, I want to reach and use every control, so that the app works for me.

#### Acceptance Criteria

1. THE System SHALL show a 3px `ink` focus ring, 3px outside each Control, in every state.
2. THE System SHALL allow every action in the app with the keyboard alone.
3. WHEN a Screen opens, THE System SHALL move keyboard focus to its heading or its first useful Control, and SHALL keep the order of Menu_Row, heading, then supporting text.
4. WHEN a Screen is left by Back, THE System SHALL return focus to the Control that opened it, where one exists.
5. THE System SHALL hide pictures that only decorate from screen readers, and SHALL give every informative picture a text alternative.
6. WHEN something changes without a Screen change, such as a rating, a pause or an error, THE System SHALL announce it in a polite live region.

*Carried from: getting-started R18.3 and R18.4; steering "Always" 3 and 7; Welcome R9. Criterion 4 comes from screen 5.4 in `screens.md`.*

### Requirement 8: Move only when it helps, and let people stop it

**User Story:** As someone who finds motion tiring, I want motion that follows my actions and that I can pause or turn off, so that I can use the app comfortably.

#### Acceptance Criteria

1. THE System SHALL animate only transform and opacity. The circles that open and close a Screen are the one exception, and use `clip-path` once each.
2. THE System SHALL take every motion length and curve from the Tokens_File, using `ease-settle` as the default curve.
3. THE System SHALL start motion only from an action: a swipe, a rating, or opening a Screen.
4. THE System SHALL show a pause and play button of at least 44px for any motion that runs by itself for more than 5 seconds, and SHALL carry the choice across the Screens it covers.
5. WHERE Reduced_Motion is on, THE System SHALL show each Screen's Finished_Picture straight away, with nothing lost.
6. WHEN Reduced_Motion is turned on or off while a Screen is shown, THE System SHALL switch without a reload.
7. THE System SHALL include a test that reads the motion styles and fails if any animation changes a property other than transform, opacity or the one allowed `clip-path` circle.
8. THE System SHALL include a test that checks every animation is switched off under Reduced_Motion.
9. WHEN a Screen that has no entrance of its own opens (the dashboard, the review card screen, the loading and problem screens, and 3.1), THE System SHALL fade it in once with `screen-fade-in`, using `time-exit` and `ease-settle`, animating opacity only, never delaying a tap, and switched off under Reduced_Motion. Screens with their own entrance and the sheets SHALL NOT use it.

*Carried from: steering "Motion"; getting-started R18.6; Welcome R3.6, R3.8 and R6, which now point here; `src/styles/reduced-motion.css`.*

### Requirement 9: Give every swipe a button and a key

**User Story:** As someone who can't swipe, I want a button and a key for every swipe, so that I can do everything.

#### Acceptance Criteria

1. THE System SHALL give every swipe or drag a button and an arrow key that do the same thing.
2. WHEN an arrow key is pressed while focus is on a button, link or other Control outside the card area, THE System SHALL NOT act on it. WHEN it is pressed from the card or the page body, THE System SHALL act on it.
3. WHILE focus is in a text field or an open dialog, THE System SHALL ignore the rating keys.

*Carried from: steering "Always" 2; archived adversarial-review-fixes 2.16 and 3.11 (B8). What each swipe does belongs to First review and Later reviews.*

### Requirement 10: Build every shared part once, from the reference pages

**User Story:** As the owner, I want every part shown in the design reference built once and reused, so that each screen is quick to assemble and the app looks like one thing.

#### Acceptance Criteria

1. THE System SHALL build each Part shown on the Reference_Pages once, as a component that takes props and holds no data logic, and every screen SHALL reuse it. The Parts are: primary, secondary, secondary-on-color, tertiary, icon, quiet-pill and large-secondary buttons; menu row (with steps, continuous, and over a picture); review card; swipe labels; rating buttons (default, chosen and dragged) with the Leave out pill; purchase details top; detail rows; banner; fresh login card; switch; ring (worth it or not, categories, and no ratings yet); money cards; All transactions card; recent ratings and purchase row; empty list; choice tile; facts list; white badge; values section and "your values"; and sheet.
2. THE System SHALL take each Part's look, sizes and drawn states from the Reference_Pages, using Tokens for every value, and SHALL re-express the page's inline styles as component styles.
3. WHEN a Reference_Page draws a value that has no Token, such as a corner radius, THE System SHALL use an existing Token if the value matches one, and SHALL otherwise add a Token, and SHALL list it for the owner to confirm.
4. WHEN a Reference_Page and the steering file or `screens.md` disagree, THE System SHALL follow the order in `design-reference/START-HERE.md` (the approved spec, then `design-system.md`, then `screens.md`, then `tokens.css`, then the pictures) and SHALL tell the owner about the conflict.
5. THE System SHALL make a white card `surface`, `radius-24` and `raise-panel`, and small white pieces such as the values `raise-piece`.
6. THE System SHALL make a review card `radius-32`, in the category color with `streak` on top: category tag top left, category shape top right, and store, amount and date bottom left. It SHALL fill the space between the header and the rating buttons.
7. THE System SHALL make rating buttons 92px tall, `radius-24`, 12px apart, with `not-worth-it-fill` or `worth-it-fill` and a cross or check in the corner. A chosen rating SHALL have a 3px `ink` edge, an `ink` corner and `aria-pressed`. While a card is dragged, the button it moves toward SHALL grow by 6 to 8%.
8. THE System SHALL make a banner 72px tall in `sheen-worth-it` with `streak-banner`, as one button.
9. THE System SHALL make a switch with two choices, each 46px tall, the chosen one `ink` with white text, as a `radiogroup` of `radio` buttons.
10. THE System SHALL make a choice tile 66px tall, `radius-22`, with a `line-tile` edge. A picked tile SHALL have a 2.5px `ink` edge, an `ink` check on its top right corner, and `aria-pressed`.
11. THE System SHALL make a purchase row at least 68px tall, as one button, with an icon tile, store, date and category, amount, a small rating icon and an arrow.
12. THE System SHALL make an All transactions card a white card 132px tall. In this version it SHALL NOT be a button and SHALL NOT have an arrow.
13. THE System SHALL make the ring in three states: worth it or not, categories, and no ratings yet. Each category on it SHALL be a 44px button with a spoken label and `aria-pressed`, and the text in the middle SHALL be announced when it changes. The ring SHALL be flat.
14. THE System SHALL make a fresh login card in the amber `category-rides` color with the `--radius-26` corner and `role="status"`.
15. THE System SHALL show an empty list as one short line on what will show up there.
16. THE System SHALL make a sheet rise from the bottom over a dark overlay, with rounded top corners and a close button.
17. THE System SHALL use the sheen only on the banner, rating buttons, review cards, pictures and the top of Purchase details, and SHALL NOT use it on white cards or rows. Small icons, checks and crosses SHALL use `streak-soft`.
18. THE System SHALL draw category shapes with `categoryShape` and `CATEGORY_SHAPES` in `design-reference/helpers.js`, never as a plain square or circle. On the dashboard ring and list, every category SHALL use the same wavy shape with 7 points.
19. THE System SHALL draw icons on a 24px grid with a 2px line and rounded ends.
20. THE System SHALL include a conformance test for each Part that checks its sizes, corners, Token use, the states drawn on the Reference_Pages, and the `aria` attributes drawn there.
21. THE System SHALL show the large secondary "Update my values" button at the bottom of the values section as a preview only: it SHALL look normal, SHALL have `aria-disabled="true"`, and SHALL do nothing on tap.

*Carried from: steering "Components" and "Everything else", and `design-reference/system/`. Widened from my second draft, which built only the parts the whole app shares. Criteria 3 and 4 respond to the audit of the Reference_Pages, which draw some raw radii and some values that differ from the steering file.*

### Requirement 11: Make sheets work for keyboard and screen reader

**User Story:** As someone who uses a keyboard or a screen reader, I want a sheet to hold my focus until I close it, so that I never end up lost behind it.

#### Acceptance Criteria

1. WHEN a sheet opens, THE System SHALL move keyboard focus into it, to its heading or its first useful Control.
2. WHILE a sheet is open, THE System SHALL keep keyboard focus inside it, and SHALL NOT let focus or a screen reader reach the page behind the overlay.
3. WHEN a person presses Escape while a sheet is open, THE System SHALL close it.
4. WHEN a sheet closes, by Escape, its close button or an action inside it, THE System SHALL return keyboard focus to the Control that opened it.
5. THE System SHALL give a sheet an accessible name from its heading, and SHALL mark it as a dialog.
6. WHERE Reduced_Motion is on, THE System SHALL show a sheet in its open state straight away, without rising.
7. THE System SHALL include a test that opens each sheet and checks criteria 1 to 5.

*New. Requirement 10.16 says what a sheet looks like. This says how it behaves. The Settings sheet (5.5) is the first sheet in the app.*

### Requirement 12: Show numbers and money the same way

**User Story:** As someone reading amounts, I want money shown consistently, so that I can compare numbers without effort.

#### Acceptance Criteria

1. THE System SHALL show one main number on each Screen, with a plain label.
2. THE System SHALL show cents in lists and whole dollars in headline numbers.
3. THE System SHALL line digits up with `tabular-nums`.
4. WHERE a Screen shows a refund, THE System SHALL show it with a plus sign.
5. WHERE a Screen shows a pending purchase, THE System SHALL show it in gray, and SHALL show pending money separately, such as "+ $72.00 pending".
6. THE System SHALL show an account only as "••" and two characters.

*Carried from: steering "Data" 1, 3 (appearance), 4 (appearance) and 5; getting-started R18.9. What counts toward a total belongs to Reviews and the Dashboard. No screen in this version shows a refund or a pending purchase, because the All transactions list is out of scope. Criteria 4 and 5 apply when one does.*

### Requirement 13: Keep the voice warm and plain

**User Story:** As someone looking at my spending, I want the app to speak kindly, so that I feel rewarded and never judged.

#### Acceptance Criteria

1. THE System SHALL NOT use the words "wasted" or "bad" about a purchase.
2. THE System SHALL say "you'd happily spend again" style wording for worth-it spending, and SHALL NOT scold.
3. WHEN an error is shown, THE System SHALL say what happened, what is safe, and what to do next, and SHALL NOT show raw error text.
4. THE System SHALL include a test that scans the screens' words for "wasted" and "bad", and a test that no Screen shows raw error text.

*Carried from: steering "Voice"; review-and-dashboard R14; getting-started R18.8 and R19.5; `src/a11y/tone.test.ts`.*

## Open questions

1. **Resolved: spoken position.** A position is spoken only where one is shown (Requirement 5.6). The welcome screens show none and get none.
2. **Resolved: sheet behavior.** Added as Requirement 11: focus moves in and stays inside, Escape closes, focus returns to the opening button.
3. **Resolved: token name.** The token is `--menu-button-tint` (Requirement 1.5). Whether it is written as a literal or as `color-mix` on `--ink` is a design-stage choice.
4. **Resolved: raw colors that already exist.** All of them are fixed in the build tasks (Requirement 1.8 to 1.10). The design lists the exact mapping. Only the alpha-only mask is exempt.
5. **Resolved: component details.** Requirements 4, 5 and 10 now follow the current steering file: no tag, three picture heights, the current list of shared parts.
6. **Resolved: unused tokens.** `--raise-counter`, `--gloss-edge` and `--raise-picked` stay in `tokens.css`, marked "not used now", and checks ignore them (Requirement 1.7). They are deprecated in the build plan (handoffs row 20). Deleting them is a later cleanup, once the three style rules stop using them.
7. **Resolved: four-word limit.** The test counts whitespace-separated words on primary and secondary buttons only (Requirement 6.8). The longest labels in the designs are four words: "Log in with Plaid", "Connect a different bank" and "Yes, delete my data".
8. **Handoffs.** Rules that belong to other specs are listed in `.kiro/specs/handoffs.md`.
9. **Resolved: page values that differ from the steering file and tokens.** Keep the values that are already built (the corners the audit found, such as the 32px values-section top, the sheet and dialog corners, the purchase details top and the fresh login card's `--radius-26`, and the radii with no token).
10. **The pale category tint.** The purchase details top draws `#D4E5F9`, a tint of the dining color. It has no token, and `tint()` in `src/ui/color.ts` already computes this kind of value from a category color. Use the function, not a token.
