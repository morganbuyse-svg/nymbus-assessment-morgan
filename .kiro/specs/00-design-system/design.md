# Design Document

## Overview

The design system already exists as rules (`.kiro/steering/design-system.md`), values (`design-reference/tokens.css`) and some tests (`src/a11y/`, `src/styles/raw-hex.test.ts`). This design closes the gaps between those and the requirements. It does three things:

1. **Enforces the rules with tests.** One set of small, pure check functions reads the source and the tokens, and a test per rule runs them. A rule that cannot be checked by a test is stated in the requirements and left to review.
2. **Brings the code in line with the final designs.** The code still has about 40 raw color values (seven of them in two design-reference files the app imports), a step tag on five screens, a menu-button tint that differs from the screens, and a flat ring that has a drop shadow. This design lists each one and says what replaces it.
3. **Builds every part shown on the reference pages** (`design-reference/system/buttons.html` and `components.html`) as a component that takes props and holds no data logic. Journey specs assemble screens from them and wire in data.

### Key decisions

| Decision | Why |
|---|---|
| Tokens stay in `design-reference/tokens.css`, which `src/main.tsx` already imports. | One place for values, as the steering file says. Moving it would break the design reference. |
| Enforce with vitest tests, not a lint plugin. | The repo has no linter. Tests already carry the contrast, tone and raw-hex rules, and run in `npm test`. |
| Put the check logic in pure functions under `src/design-system/checks/`, and test those functions with fast-check. | The scanner, contrast calculation, word counter and motion checker are logic with many inputs. A wrong checker silently weakens every rule. |
| Where the final design and today's code disagree, the design wins. | The owner updated the designs after the code was built. Each difference is listed below for the owner to confirm. |
| The design system builds every part on the reference pages. Journey specs assemble screens and wire data and flow. | The reference pages were made from the final screens, so there is one source for every part. Parts are built once and tested once, and no part waits for a journey spec. |

## Architecture

```mermaid
flowchart LR
    T[design-reference/tokens.css] --> S[src/styles/*.css<br/>src/ui components]
    S --> Scr[Screens in src/screens]
    T --> C
    S --> C
    Scr --> C
    subgraph C[src/design-system/checks - pure functions]
      L[scanLiterals]
      K[contrast]
      W[countWords]
      M[motionViolations]
    end
    C --> Tst[vitest tests run by npm test]
```

The checks read three things: the token file, the source files under `src/`, and the motion styles in `design-reference/motion.css` and `src/styles/`. They never change anything. A failing test names the file, line and rule.

## Components and Interfaces

### Check functions (new, `src/design-system/checks/`)

| Function | Input | Output | Used by |
|---|---|---|---|
| `scanLiterals(file, text)` | A file path and its text | A list of `{ file, line, kind, text }` for each color literal (hex, `rgb()`, `rgba()`, `hsl()`) and each `box-shadow` or `drop-shadow` literal. It reads declaration values, and SVG color attributes in TSX, and never selectors, so an id such as `#face` is not a color. It skips comments, `var(--…)` references, and color inside a mask declaration | Requirements 1.2 to 1.4, 1.8, 1.9, 8.2 |
| `contrast(a, b)` | Two colors | The WCAG contrast ratio, from 1 to 21 | Requirement 3 |
| `countWords(label)` | A button label | The number of whitespace-separated words | Requirement 6.8 |
| `motionViolations(css)` | CSS text with `@keyframes` | A list of `{ keyframes, property }` for each animated property that is not `transform` or `opacity`, with `clip-path` allowed only in the named opening and closing keyframes | Requirements 8.1, 8.7 |

`contrast` is today a copy inside `src/a11y/colors.test.ts`. It moves to `checks/contrast.ts`, and that test imports it. Nothing else changes in that test.

### Tokens (changes to `design-reference/tokens.css`)

New tokens, each with a comment saying what it is for (Requirement 1.6):

| Token | Value | Replaces |
|---|---|---|
| `--menu-button-tint` | `ink` at 8% | The raw `rgb(18 20 19 / 8%)` in the HTML, and the white-at-55% the code uses on over-picture buttons |
| `--menu-button-tint-bright` | white at 55% | The raw `rgb(255 255 255 / 55%)` in `ui.css`, `intro.css` and `import-screens.css`, now used only on 3.8 and 5.4 |
| `--gloss-top` | 20% white fading to clear over the top 45% | The same gradient written in `intro.css`, `import-screens.css`, `nice-job.css`, `problem-screen.css` and (at 40%) `review.css` |
| `--sheen-edge` | `inset 0 1.5px 0` in white at 60% | `review.css` line 117 |
| `--inset-shade` | `0 -10px 0 inset` in `ink` at 12% | `import-screens.css` line 143 |
| `--shadow-badge` | `drop-shadow(0 18px 22px` in `ink` at 35%`)` | `import-screens.css` line 189, `nice-job.css` line 45 |
| `--shadow-shape` | `drop-shadow(0 8px 10px` in `ink` at 30%`)` | `import-screens.css` lines 175 and 219, `nice-job.css` line 75 |
| `--card-tag-fill` | `ink` at 92% | `review.css` line 138 |
| `--button-primary-hover` | `#2E3330` | `design-reference/motion.css` line 151 |
| `--button-primary-pressed` | `#4B534D` | `design-reference/motion.css` line 96 |
| `--button-secondary-hover` | `ink` at 8% | `design-reference/motion.css` line 154 |
| `--button-secondary-pressed` | `ink` at 16% | `design-reference/motion.css` line 99 |
| `--shadow-sort-card` | `0 12px 20px -8px` in `ink` at 50% | `design-reference/motion.css` line 1364 |
| `--ease-rate-exit` | `cubic-bezier(0.5, 0, 0.7, 1)` | `ease-exit` for a rated card leaving only. It starts gently, so the card moves for the whole 0.55s. `ease-exit` still serves the spring back |
| `--phone-backdrop` | `#F4F6F3` | A flat neutral behind the phone frame on an iPad or desktop (Requirement 4.11) |
| `--time-rate-exit` | `0.55s` | A rated card leaving no longer shares `--time-exit` (0.3s), which still serves the spring back, the details page and the screen fade |

`--raise-counter`, `--gloss-edge` and `--raise-picked` stay, marked "not used now", and every check ignores them. The cleanup step is in the tasks.

### Shared parts (new or changed, `src/ui/`)

| Part | Change |
|---|---|
| `MenuRow` | Takes a `tone` prop: `default` (uses `--menu-button-tint`) or `bright` (uses `--menu-button-tint-bright`). Replaces the single white-55% rule on `.menu-row--over-picture .icon-button`. |
| `ProgressBar` (new) | Props: `steps` (a number, or `"continuous"`), `current`, `label`. Draws one 8px bar for each step, 6px apart, or one continuous bar. Speaks "Step N of M" for steps and takes a spoken text for continuous. |
| `PhoneFrame` (new, `src/ui/PhoneFrame.tsx`) | `shouldShowPhoneFrame` is true for a window at least 700px wide and 600px tall that is not inside a frame. `PhoneFrame` draws the real app in a same-origin 390 x 844 iframe (title "Worth It, shown as a phone") inside a plain phone on the flat `--phone-backdrop`, and scales the whole phone down, never up, to fit the window height. `main.tsx` shows it instead of `App`. `main.tsx` marks the html element of the framed copy with `in-phone-frame`, which makes `.menu-row`, `.load-state__menu-row` and `.details-top__menu` 68px tall with 12px of top padding. Requirements 4.11 and 4.12. |
| `Sheet` (new) | Wraps the open-and-close behavior of a dialog: moves focus in, keeps it inside, closes on Escape, returns focus to the opener, and sets `role="dialog"` with a name from its heading. `SettingsSheet` is rebuilt on it. |
| `Tag` | Stays for now. Every use is a step tag above a heading, which the designs no longer have: "Step N of 3" on `Screen05`, `Screen06` and `Screen07`, "N picked" on `Screen06`, "N of M" on `ReviewScreen`, and "5 of 5" on `NiceJobScreen`. Each journey spec replaces its own with the `ProgressBar` or plain text. The category tag on a review card is a different part and stays. |

### Parts inventory

Every part below is shown on the reference pages, and the design system builds each one. "Live code" is what I checked in the repo. "Not checked" means I have not looked, and the build task audits it before replacing it.

| Part | Reference page | Live code today |
|---|---|---|
| Primary, secondary, secondary-on-color, tertiary, icon, quiet pill | `buttons.html` (with a state table) | Primary, secondary, tertiary and icon exist, with heights of 54, 50 and 44. Loading (`aria-busy`) exists. Quiet pill and secondary-on-color: not found |
| Large secondary ("Update my values") | `buttons.html` | Not found |
| Menu row: with steps, continuous, over a picture | `components.html` | `MenuRow` exists with no tone. The two progress bars are new |
| Review card, swipe labels | `components.html` | Review card exists, and its look differs. Swipe labels: not checked |
| Rating buttons: default, chosen, dragged, with the Leave out pill | `buttons.html`, `components.html` | `.rating-button` exists. The 92px size is not found |
| Purchase details top, detail rows | `components.html` | `PurchaseDetails` exists. Not checked in detail |
| Banner (72px), switch (46px), All transactions card (132px), money cards | `buttons.html`, `components.html` | Not found |
| Ring: three states | `components.html` | A gauge exists instead |
| Fresh login card | `components.html` | Not found |
| Recent ratings and purchase row (68px) | `components.html` | Purchase row exists in `review.css` |
| Empty list | `components.html` | Not checked |
| Choice tile (66px) | `buttons.html`, `components.html` | Exists in `screen05.css` |
| Facts list on Connect | `components.html` | Not checked |
| White badge (lock, heart or a count) | `components.html` | Exists in pieces on three screens. Not checked |
| Values section and "your values" | `components.html` | Not found |
| Sheet and dialog | `components.html` | `SettingsSheet` exists |

Left to the journey specs: the drawings and confetti that belong to one screen, such as the intro scene, the problem screen pictures and the lock animation.

### Reference audit

The audit read both pages, section by section. Its findings:

- **States.** `buttons.html` draws six states in a table: Default, Hover, Keyboard focus, Pressed, Disabled and Loading. Primary, secondary and secondary-on-color draw all six. Tertiary, icon and quiet pill draw five, because loading does not apply. The other parts draw only the states they have, such as "chosen" for rating buttons and "tapped" for a ring category.
- **Accessibility markup is drawn.** The pages carry `aria-pressed` on chosen and picked parts, `radiogroup` and `radio` on the switch, `progressbar` with value attributes on the continuous menu row, `role="status"` on the fresh login card, and `role="dialog"` with `aria-modal` on the delete-data dialog. Each part's build copies these.
- **The "We keep" and "We never keep" lists** belong to screen 3.8. They are content inside a dialog and not a separate part.
- **Sizes match.** Every size in Requirements 6 and 10 appears on the pages: 54, 50, 92, 72, 46, 66, 68 and 132px.
- **Inline styles.** The pages are built from inline `style` attributes, so each part is rebuilt as component styles with Tokens.
- **Raw hex values are mostly copies of tokens.** `#267EE0` is `--category-dining`, `#E1E6DF` is `--line-card`, `#586059` is `--ink-muted` and `#FFFFFF` is `--surface`. `#D4E5F9` is the pale tint on the purchase details top, which `tint()` in `src/ui/color.ts` computes from the category color.
- **Corners that differ.** The values section draws 32px, the sheet 32px, the delete dialog 36px, the purchase details top 24px, and the fresh login card is `radius-24` in `screens.md` but `radius-26` in `tokens.css`. Radii of 6px, 8px, 9px and 12px have no token. Each is listed for the owner (Requirement 10.3).

### Existing tests kept

`src/a11y/colors.test.ts`, `dining-contrast.test.ts`, `tone.test.ts`, `screens.a11y.test.tsx`, `setup.a11y.test.tsx` and `src/styles/reduced-motion.css` stay. `src/styles/raw-hex.test.ts` is replaced by the repo-wide scan, once that passes.

## Data Models

### Literal mapping (Requirement 1.10)

Every raw color literal in `src/` today, and what replaces it. "Exact" means the value is identical. "Nearest" means a token exists that is close but not identical, and the owner should confirm the small visual difference.

| File and line | Today | Replacement | Match |
|---|---|---|---|
| `src/ui/CategoryShape.tsx` 26, 27 | `#FFFFFF` stops at .95 and .32 | `var(--surface)` with the same opacity | Exact |
| `src/ui/CategoryBadge.tsx` 18, 19 | `#FFFFFF` stops at .6 and 0 | `var(--surface)` with the same opacity | Exact |
| `src/screens/NiceJobScreen.tsx` 133 to 135 | `#FFFFFF` stops at 0, .6, 0 | `var(--surface)` with the same opacity | Exact |
| `src/ui/color.ts` 17 | White at computed alpha | `color-mix(in srgb, var(--surface) N%, transparent)` | Exact |
| `design-reference/helpers.js` 58 | The same computed white alpha, copied from `color.ts` | `color-mix(in srgb, var(--surface) N%, transparent)` | Exact. Owner check: this is a design-reference file |
| `design-reference/helpers.js` 49 | Default ink `"#121413"` in `readableUnderInk` | Make the ink a required argument and pass the `--ink` value from the caller | Exact. Owner check: this is a design-reference file |
| `design-reference/motion.css` 96, 99, 151, 154 | Button pressed and hover colors, `#4B534D`, `ink` 16%, `#2E3330`, `ink` 8% | `--button-primary-pressed`, `--button-secondary-pressed`, `--button-primary-hover`, `--button-secondary-hover` | Exact. Owner check: this is a design-reference file |
| `design-reference/motion.css` 1364 | `0 12px 20px -8px` `ink` 50% on the sort card | `var(--shadow-sort-card)` | Exact. Owner check: this is a design-reference file |
| `design-reference/motion.css` 30 | A shape mask written as a data URL | Unchanged | The named exception for masks (Requirement 1.8) |
| `intro.css` 34, `import-screens.css` 22, `nice-job.css` 22, `problem-screen.css` 19 | White 20% to clear at 45% | `var(--gloss-top)` | Exact |
| `review.css` 116 | White 20% to clear at 40% | `var(--gloss-top)` | Nearest. Owner check: 40% vs 45% |
| `review.css` 117 | Inset white 60% | `var(--sheen-edge)` | Exact |
| `review.css` 138 | `ink` at 92% | `var(--card-tag-fill)` | Exact |
| `intro.css` 143 | `ink` 45%, `0 6px 14px -4px` | `var(--raise-small)` | Nearest. Owner check: shadow is slightly larger |
| `intro.css` 179 (`.intro__skip`) | White at 55% | `var(--menu-button-tint)` | Design wins. The designs for 1.1 to 1.3 draw Skip as `ink` at 8% |
| `ui.css` 33 | White at 55% on every over-picture button | `var(--menu-button-tint)`, with `var(--menu-button-tint-bright)` for the `bright` tone | Design wins. Only 3.8 and 5.4 are drawn with the bright tint |
| `import-screens.css` 45 | White at 55% on the pause button of the retired last-week screen | `var(--menu-button-tint)` | Design wins. 4.2 uses `ink` at 8% |
| `import-screens.css` 143 | `ink` 12% inset | `var(--inset-shade)` | Exact |
| `import-screens.css` 175 | `drop-shadow` `ink` 28% `0 8px 8px` | `var(--shadow-shape)` | Nearest. Owner check: 28% vs 30% |
| `import-screens.css` 189, `nice-job.css` 45 | `drop-shadow` `ink` 35% `0 18px 22px` | `var(--shadow-badge)` | Exact |
| `import-screens.css` 219, `nice-job.css` 75 | `drop-shadow` `ink` 30% `0 8px 10px` | `var(--shadow-shape)` | Exact |
| `gauge.css` 27 | `drop-shadow` `ink` 16% `0 5px 5px` | Remove | Design wins. The steering file says the ring is always flat. The one line is removed here so the scan passes. The Dashboard spec rebuilds the ring itself |
| `problem-screen.css` 13 | `#B9A8FF` on the "slow" picture | `var(--light-purple)` | Design wins. The 3.4 screen draws its picture on `light-purple` |
| `setup-screen06.css` 39, 40 | `#000` in a `mask-image` | Unchanged | The named exception for masks (Requirement 1.8) |

### Check result shape

```ts
interface LiteralHit {
  file: string;       // path from the repo root
  line: number;       // 1-based
  kind: "color" | "shadow";
  text: string;       // the literal as written
}
interface MotionViolation {
  keyframes: string;  // name from @keyframes
  property: string;   // the property that is not allowed
}
```

## Correctness Properties

*A property is a statement that should hold for every valid input. These properties test the check functions, which are logic with many possible inputs. The visual and interaction rules are covered by example tests in the Testing Strategy.*

### Property 1: The literal scanner finds exactly the literals that are there

*For any* generated source text made of ordinary declarations, `var(--token)` references, comments, masks that use color only for transparency, and a known set of injected color and shadow literals at known lines, the scanner reports exactly the injected literals, at the right file and line, and reports nothing when none were injected. A literal inside a comment, or color inside a mask declaration, is not reported, and the same literal anywhere else is.

**Validates: Requirements 1.2, 1.3, 1.4, 1.8**

### Property 2: Contrast is symmetric, bounded and decides pass or fail correctly

*For any* two colors `a` and `b`, `contrast(a, b)` equals `contrast(b, a)`, lies between 1 and 21, equals 1 when `a` equals `b`, and a pair passes the 4.5 to 1 rule exactly when the ratio is at least 4.5.

**Validates: Requirements 3.1, 3.3**

### Property 3: The word counter counts words, whatever separates them

*For any* list of non-empty words joined by any run of whitespace, with any leading or trailing whitespace, `countWords` returns the number of words, and a primary or secondary label passes the limit exactly when that number is at most four.

**Validates: Requirements 6.8**

### Property 4: The motion checker flags exactly the disallowed properties

*For any* generated `@keyframes` block that animates a set of properties, `motionViolations` reports each property that is not `transform` or `opacity`, and does not report a `clip-path` in a keyframe named as an opening or closing circle. It reports nothing when every property is allowed.

**Validates: Requirements 8.1, 8.7**

### Property 5: Dollar formats have the right number of decimals

*For any* finite amount, the whole-dollar format contains no decimal point, the cents format contains exactly two digits after the decimal point, and both read back to the amount within rounding.

**Validates: Requirements 12.2**

## Error Handling

- **A check cannot read its input** (the token file is missing, or a stylesheet is malformed): the test fails with the file name and a plain message. It never passes by skipping.
- **A literal is found:** the test lists every hit as `file:line  kind  text`, so the fix is visible.
- **A token is referenced but not defined:** the unused-token and scan tests fail with the token name.
- **A component receives an invalid prop** (a `ProgressBar` with `current` greater than `steps`): it clamps to the last step and logs nothing. It does not throw on a screen.
- **Reduced motion changes while a screen is open:** handled by the existing media query in `src/styles/reduced-motion.css`. No code path depends on reading the setting once.
- **A sheet is opened with no opener** (opened by code): focus returns to the page body, and the test for this case documents it.

## Testing Strategy

Property tests use `fast-check`, which is already installed, with vitest, and run at least 100 iterations each. Each is tagged `Feature: design-system, Property N: <title>`.

| Requirement | Test | Kind |
|---|---|---|
| 1.2 to 1.4, 1.8 | Property 1 on the scanner | Property |
| 1.2, 1.3, 1.9 | Scan the real `src/`, `design-reference/motion.css` and `design-reference/helpers.js` and expect no hits | Example |
| 1.5, 1.7 | Tokens exist, are used, and unused ones are marked | Example |
| 2.1 to 2.3 | Hue check of every rating and status token, and render each rating control | Example |
| 3.1, 3.3 | Property 2, then every text and background pair the screens use | Property, example |
| 3.2, 3.4 | White-text tokens, and an axe scan of every screen | Example |
| 4.1 to 4.10 | CSS rule checks on the shared layout, and DOM order of the frame | Example |
| 4.11, 4.12 | `src/ui/PhoneFrame.test.tsx`: shows on desktop and iPad mini sizes, not on phones, a sideways phone or inside itself; iframe title, size and fit | Example |
| 5.1 to 5.6 | Render the three menu-row variants, and check the two tints, step counts and spoken text | Example |
| 6.1 to 6.7 | CSS and render checks for each button type, size, state and loading | Example |
| 6.8 | Property 3, then run it over every primary and secondary label in the screens | Property, example |
| 7.1 to 7.6 | Focus ring rule, keyboard use, focus on open and return, axe, live regions | Example, integration |
| 8.1, 8.7 | Property 4, then run it over `motion.css` and `src/styles/` | Property, example |
| 8.2 to 8.8 | Motion lengths from tokens, pause control, reduced motion with a media query mock, live switch | Example |
| 9.1 to 9.3 | Per review screen, each action by swipe, button and key, and ignored keys | Integration |
| 10.1 to 10.20 | One conformance test per part: sizes, corners, Token use, the states and the `aria` attributes drawn on the reference pages | Example |
| 11.1 to 11.7 | Open each sheet and check focus in, focus trap, Escape, focus return, role, and reduced motion | Example, integration |
| 12.2 | Property 5, if `src/domain/stats.property.test.ts` does not already cover it | Property |
| 12.1, 12.3 to 12.6 | Render checks and a CSS check for `tabular-nums` | Example |
| 13.1, 13.3, 13.4 | The existing tone scan and a raw-error scan | Example |

Not mechanically testable, and left to review: Requirements 1.1 (all spacing, type and radii come from tokens), 1.6, 1.10, 8.3, 12.1 and 13.2. Requirements 12.4 and 12.5 are rules for a screen that does not exist yet, and are tested when one does. Layout at real widths (Requirements 4.7 to 4.9) is checked by CSS rules in tests and by hand in a browser at 320, 390 and 430 pixels.

### Items for the owner to confirm

1. `review.css` uses the 40% gloss and the design token is 45%. Accept the five-point change, or add a second token.
2. The bloom-card shadow in `intro.css` and the lock sticker shadow in `import-screens.css` map to the nearest tokens. Accept the small differences.
3. `gauge.css` drops its shadow because the ring is flat. The one line is removed in the design-system tasks, and the Dashboard spec rebuilds the ring.
4. Only 3.8 and 5.4 use the bright menu tint in the final designs. Confirm there are no others.
