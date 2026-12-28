# Implementation Plan: Design System

## Overview

The plan builds the check functions first, adds the new tokens, replaces every raw color in `src/`, and then builds every part shown on the reference pages (`design-reference/system/buttons.html` and `components.html`), each with a conformance test. It finishes with a test for each shared rule. The language is TypeScript, tested with vitest, fast-check and Testing Library, which the repo already uses. Each part takes props and holds no data logic. Journey specs assemble screens from the parts and wire in data and flow.

## Tasks

- [x] 1. Build the check functions in `src/design-system/checks/`
  - [x] 1.1 Write `scanLiterals(file, text)`
    - Report color literals (hex, `rgb()`, `rgba()`, `hsl()`) and `box-shadow` and `drop-shadow` literals as `{ file, line, kind, text }`
    - Read declaration values and SVG color attributes, never selectors
    - Skip comments, `var(--…)` references, and color inside a mask declaration
    - _Requirements: 1.2, 1.3, 1.4, 1.8_
  - [x] 1.2 Write property test for the literal scanner
    - **Property 1: The literal scanner finds exactly the literals that are there**
    - **Validates: Requirements 1.2, 1.3, 1.4, 1.8**
  - [x] 1.3 Move `contrast` out of `src/a11y/colors.test.ts` into `checks/contrast.ts`
    - Import it back into that test with no change in behavior
    - _Requirements: 3.1, 3.3_
  - [x] 1.4 Write property test for contrast
    - **Property 2: Contrast is symmetric, bounded and decides pass or fail correctly**
    - **Validates: Requirements 3.1, 3.3**
  - [x] 1.5 Write `countWords(label)`
    - Count whitespace-separated words
    - _Requirements: 6.8_
  - [x] 1.6 Write property test for the word counter
    - **Property 3: The word counter counts words, whatever separates them**
    - **Validates: Requirements 6.8**
  - [x] 1.7 Write `motionViolations(css)`
    - Read `@keyframes` blocks and report each property other than `transform` and `opacity`, allowing `clip-path` only in the named opening and closing keyframes
    - _Requirements: 8.1, 8.7_
  - [x] 1.8 Write property test for the motion checker
    - **Property 4: The motion checker flags exactly the disallowed properties**
    - **Validates: Requirements 8.1, 8.7**

- [x] 2. Add the new tokens
  - [x] 2.1 Add the tokens to `design-reference/tokens.css`, each with a comment saying what it is for
    - `--menu-button-tint`, `--menu-button-tint-bright`, `--gloss-top`, `--sheen-edge`, `--inset-shade`, `--shadow-badge`, `--shadow-shape`, `--card-tag-fill`, the four `--button-*-hover` and `--button-*-pressed` tokens, and `--shadow-sort-card`, with the values in the design
    - Leave `--raise-counter`, `--gloss-edge` and `--raise-picked` in place, marked "not used now"
    - _Requirements: 1.5, 1.6, 1.7_
  - [x] 2.2 Write the token-usage test
    - Check every token is defined, every referenced token exists, and every unused token is marked "not used now"
    - _Requirements: 1.5, 1.7_

- [x] 3. Replace every raw color literal, following the mapping table in the design
  - [x] 3.1 Replace the white stops and computed alpha
    - `CategoryShape.tsx`, `CategoryBadge.tsx` and `NiceJobScreen.tsx` use `var(--surface)` with the same opacity
    - `src/ui/color.ts` uses `color-mix(in srgb, var(--surface) N%, transparent)`
    - _Requirements: 1.2, 1.9_
  - [x] 3.2 Replace the gloss, sheen edge and card tag values
    - `intro.css`, `import-screens.css`, `nice-job.css`, `problem-screen.css` and `review.css` use `--gloss-top`
    - `review.css` uses `--sheen-edge` and `--card-tag-fill`
    - _Requirements: 1.2, 1.9_
  - [x] 3.3 Replace the shadows
    - `import-screens.css` and `nice-job.css` use `--shadow-badge`, `--shadow-shape` and `--inset-shade`
    - `intro.css` bloom card uses `--raise-small`
    - _Requirements: 1.3, 1.9_
  - [x] 3.4 Replace the menu-button tint
    - Add a `tone` prop (`default` or `bright`) to `MenuRow` in `src/ui/MenuRow.tsx`
    - Update the over-picture button rule in `src/styles/ui.css`, `.intro__skip` in `intro.css` and the pause button in `import-screens.css` to use `--menu-button-tint`, with `--menu-button-tint-bright` for the `bright` tone
    - _Requirements: 1.5, 5.2_
  - [x] 3.5 Fix the problem picture and the ring shadow
    - `problem-screen.css` draws the "slow" picture on `var(--light-purple)`
    - Remove the one `drop-shadow` line from `gauge.css`
    - _Requirements: 1.2, 1.3, 1.9_
  - [x] 3.6 Replace the literals in the two design-reference files the app imports
    - `design-reference/motion.css`: the button hover and pressed colors and the sort-card shadow use the new tokens
    - `design-reference/helpers.js`: the sheen uses `color-mix`, and `readableUnderInk` takes its ink as an argument
    - The owner approved these edits to the design-reference files
    - _Requirements: 1.2, 1.3, 1.9_
  - [x] 3.7 Write the repo-wide scan test and retire `src/styles/raw-hex.test.ts`
    - Run `scanLiterals` over every Source_Code file, including `motion.css` and `helpers.js`, and fail with the file and line
    - Delete the old two-file test once this one passes
    - _Requirements: 1.2, 1.3, 1.4, 1.9_

- [x] 4. Checkpoint
  - Run `npm test`. Confirm the scan finds nothing, the token test passes, and the existing contrast, tone and reduced-motion tests still pass. Ask the user if questions arise.

- [x] 5. Build the shared infrastructure
  - [x] 5.1 Create `ProgressBar` in `src/ui/ProgressBar.tsx`
    - Steps: one 8px bar per step, 6px apart, `ink` for finished and current, `track` for the rest, spoken "Step N of M"
    - Continuous: one bar with `role="progressbar"`, `aria-valuemin`, `aria-valuemax`, `aria-valuenow` and `aria-valuetext`
    - Clamp `current` to the last step
    - _Requirements: 5.4, 5.5, 10.1_
  - [x] 5.2 Create `Sheet` in `src/ui/Sheet.tsx`
    - Move focus in on open, keep it inside, close on Escape, return focus to the opener, `role="dialog"` with `aria-modal` and a name from the heading, and show open straight away under reduced motion
    - _Requirements: 10.16, 11.1, 11.2, 11.3, 11.4, 11.5, 11.6_
  - [x] 5.3 Rebuild `SettingsSheet` on `Sheet`
    - Keep its rows and behavior
    - _Requirements: 11.1, 11.4_

- [x] 6. Build the buttons and menu rows, from `buttons.html` and `components.html`
  - [x] 6.1 Build the button parts: primary, secondary, secondary-on-color, tertiary, icon, quiet pill and large secondary
    - Draw the states shown on the page: default, hover, keyboard focus, pressed, disabled, and loading for primary and secondary, using the new button tokens
    - Write a conformance test for sizes, corners, Token use, states and spoken labels
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 10.1, 10.2, 10.20_
  - [x] 6.2 Build the menu row variants: with steps, continuous and over a picture
    - Use `MenuRow` with the tone prop and `ProgressBar`, and write a conformance test
    - _Requirements: 5.1, 5.2, 5.4, 10.1, 10.20_

- [x] 7. Build the review parts, from `components.html` and `buttons.html`
  - [x] 7.1 Build the review card and swipe labels
    - Write a conformance test
    - _Requirements: 10.1, 10.6, 10.17, 10.20_
  - [x] 7.2 Build the rating buttons (default, chosen and dragged) and the Leave out pill
    - Write a conformance test, including `aria-pressed` on the chosen state
    - _Requirements: 10.1, 10.7, 10.20_

- [x] 8. Build the setup and connect parts
  - [x] 8.1 Build the choice tile
    - Write a conformance test, including `aria-pressed` and the check on a picked tile
    - _Requirements: 10.1, 10.10, 10.20_
  - [x] 8.2 Build the facts list
    - A real list, as drawn on the page, with a conformance test
    - _Requirements: 10.1, 10.20_
  - [x] 8.3 Build the white badge
    - It holds the lock, the heart or a count, with a conformance test. Audit the three screens that draw a badge today before replacing them
    - _Requirements: 10.1, 10.17, 10.20_

- [x] 9. Build the dashboard parts
  - [x] 9.1 Build the switch and the ring (worth it or not, categories, and no ratings yet)
    - Use `helpers.js` for the pieces, make each category a 44px button with a spoken label, and keep the ring flat
    - Write conformance tests for both
    - _Requirements: 10.1, 10.9, 10.13, 10.18, 10.20_
  - [x] 9.2 Build the banner, money cards and All transactions card
    - Write conformance tests
    - _Requirements: 10.1, 10.8, 10.12, 10.17, 10.20_
  - [x] 9.3 Build the purchase row and recent ratings, detail rows, purchase details top and empty list
    - The purchase details top uses `tint()` for its pale color. Write conformance tests
    - _Requirements: 10.1, 10.11, 10.15, 10.17, 10.20_
  - [x] 9.4 Build the fresh login card, values section and "your values"
    - Use `--radius-26` for the fresh login card and `role="status"`. Write conformance tests
    - _Requirements: 10.1, 10.14, 10.20_

- [x] 10. Checkpoint
  - Run `npm test`. Confirm every part has a passing conformance test, and that each page value that differs from the steering file or tokens has been listed for the owner. Ask the user if questions arise.

- [x] 11. Add a test for each shared rule
  - [x] 11.1 Contrast, rating colors and color-never-alone
    - Check every text and background pair in every state with `contrast`, check no rating token is red, and run an axe scan on every part
    - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4_
  - [x] 11.2 Motion and reduced motion
    - Run `motionViolations` over `design-reference/motion.css` and `src/styles/`, check durations come from tokens, check every animation is off under a reduced-motion media query, and check the screen switches without a reload
    - _Requirements: 8.1, 8.2, 8.4, 8.5, 8.6, 8.7, 8.8_
  - [x] 11.3 Button labels
    - Run `countWords` over every primary and secondary button label in the screens and fail above four
    - _Requirements: 6.8_
  - [x] 11.4 Layout and spoken position
    - Check the frame width and margins, the order of menu row, heading and supporting text, one heading size, the three picture heights, the white pages, and spoken position rules. Check each journey screen has no step tag once that screen has been moved
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.10, 5.3, 5.6_
  - [x] 11.5 Focus, keyboard and swipe parity
    - Check the focus ring, keyboard use of every action, focus on open and on return, live-region announcements, arrow keys ignored on unrelated controls and in fields, and a button and key for every swipe
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 9.1, 9.2, 9.3_
  - [x] 11.6 Sheen, numbers and tone
    - Check the sheen rule, `tabular-nums`, the account format, and the tone and raw-error scans
    - _Requirements: 10.17, 12.3, 12.6, 13.1, 13.3, 13.4_
  - [x] 11.7 Write property test for the dollar formats
    - Skip if `src/domain/stats.property.test.ts` already covers it
    - **Property 5: Dollar formats have the right number of decimals**
    - **Validates: Requirements 12.2**

- [x] 12. Checkpoint
  - Run `npm test` and `npm run build`. Confirm every rule and every part has a passing test and the app still builds. Ask the user if questions arise.

- [x] 13. Clean up the deprecated tokens, after the journey specs have moved off the old tag
  - Move `src/styles/dashboard.css`, `ui.css` and `setup-screen06.css` off `--raise-counter`, `--gloss-edge` and `--raise-picked`, then delete the three tokens from `tokens.css`
  - Do this only once `Tag` is no longer rendered by `Screen05`, `Screen06`, `Screen07`, `ReviewScreen` and `NiceJobScreen`
  - Done: no screen renders `Tag` any more, so only `.tag` in `ui.css` still used `--gloss-edge` and `--raise-counter`. Its shadow is removed and all three tokens are deleted. The retired reference pages that mention them lose those shadows
  - _Requirements: 1.7_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster first pass. The property tests check the check functions themselves and are not required by an acceptance criterion.
- Requirements 1.1, 1.6, 1.10, 8.3, 12.1 and 13.2 cannot be tested mechanically and are left to review. Requirements 4.7 to 4.9 are checked by CSS rules in tests and by hand in a browser at 320, 390 and 430 pixels.
- Requirements 12.4 and 12.5 (refund plus sign, pending in gray) have no screen in this version and are tested when one exists.
- Each part is built from the reference pages, which are made from the final screens. Where a page value has no token or differs from the steering file, the build lists it for the owner and does not guess (Requirements 10.3 and 10.4).
- Parts that take data, such as the ring and the purchase row, take it as props. The Dashboard spec supplies the data and the logic for it.
- Journey specs depend on tasks 5 to 9, and replace their own step tags with `ProgressBar` or plain text when they assemble their screens.
- The owner approved editing `design-reference/motion.css` and `helpers.js` (task 3.6).
- Open questions 9 and 10 in the requirements (page corners that differ from the steering file, and radii with no token) are decided at the task 10 checkpoint. Each part's build lists what it found instead of guessing.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.3", "1.5", "1.7", "2.1"] },
    { "id": 1, "tasks": ["1.2", "1.4", "1.6", "1.8", "3.1", "3.2", "5.1", "5.2"] },
    { "id": 2, "tasks": ["3.3", "3.5", "5.3"] },
    { "id": 3, "tasks": ["3.4"] },
    { "id": 4, "tasks": ["3.6"] },
    { "id": 5, "tasks": ["2.2", "3.7"] },
    { "id": 6, "tasks": ["4"] },
    { "id": 7, "tasks": ["6.1", "6.2", "7.1", "7.2", "8.1", "8.2", "8.3", "9.1", "9.2", "9.3", "9.4"] },
    { "id": 8, "tasks": ["10"] },
    { "id": 9, "tasks": ["11.1", "11.2", "11.3", "11.4", "11.5", "11.6", "11.7"] },
    { "id": 10, "tasks": ["12"] },
    { "id": 11, "tasks": ["13"] }
  ]
}
```
