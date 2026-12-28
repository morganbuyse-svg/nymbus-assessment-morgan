---
inclusion: always
---

# Design system

The rules every screen follows. Values live in one place, the tokens file, so this page names tokens and doesn't repeat their values.

- Tokens: #[[file:design-reference/tokens.css]]. Ignore any token marked "not used now".
- What each screen says and does: `design-reference/screens.md`. Read the section for the screen you are building.
- Screens have numbers such as 5.4: the journey, then the screen's place in it. A two-digit number, such as 31, is an old one. The tables at the top of `screens.md` match them.
- Animations: `design-reference/motion.css`. Maths: `design-reference/helpers.js`. Sample purchases: `design-reference/sample-data.json`.
- Pictures: `design-reference/screens/` and `design-reference/system/`.

The feel is white, clean and vibrant, with chunky, rounded, glossy shapes. Every page is white. Color comes from the category shapes, the cards and the lime.

The big moments, such as welcome and nice job, sit on `light-purple` with white badges and `ink` text. The problem screens use `light-purple` for their picture too, but no badge and no confetti. Never use a full violet, pink or green screen.

It rewards people and never scolds them.

## Always

1. Use tokens for color, type, spacing, corners, shadows and motion. No one-off values.
2. Every swipe or drag also has a button and an arrow key.
3. Tap targets are at least 44px.
4. Color never works alone. Pair it with an icon, a label or a number.
5. No red. "Not worth it" is lavender, so it doesn't read as an error.
6. Text reaches at least 4.5 to 1 contrast in every state.
7. With reduced motion on, each screen shows its finished state straight away and nothing is lost.
8. Accounts appear only as ••42.

## Building

1. Match the reference page in the first build, at 390 x 844.
2. Use the shared components first. If one is wrong, fix the shared one.
3. Every value comes from `tokens.css`. Ask the owner before adding one.
4. Point to a requirement, file or component that exists instead of writing it again.
5. Keep code and tests that still work. Only write tasks for what's different, with the tests inside each task.
6. While building, run only the tests for what changed. Run all of them once at the end.

## Layout

- On an iPad or desktop (window at least 700px wide and 600px tall, and not already inside a frame), the real app shows in a same-origin 390 x 844 iframe inside a plain phone on a flat `phone-backdrop` background, with 12px more above the top row inside the frame, scaled down to fit short windows. Phones, including a phone turned sideways, get the plain app.
- Mobile first, 390 x 844. **One screen layout, shared by every screen:** 20px side margins, 24px from a picture to the text below it, 40px under the last button, and one screen heading size, `heading-1`. Set these once in the layout, never screen by screen.
- Every screen and sheet is built in this order:
  1. **Menu row**, 56px tall. Back is on the left. Close, skip, pause or manage are on the right. Keep the space even when it is empty.
  2. **Progress bar**, in the menu row, for setup and reviews.
  3. **Heading**
  4. **Supporting text**, if needed
- On picture screens, the menu row sits over the picture with round buttons tinted with `ink` at 8%. The heading goes below the picture.
- Pictures come in three heights, and every screen in a group uses the same one: `picture-full` (4.1, 4.2, 4.6, 6.4, 6.5, 6.6), `picture-xl` (1.1, 1.2, 1.3) and `picture-standard` (every problem screen). All but full have `radius-36` bottom corners.

## Components

Pictures of all of these are in `design-reference/system/`.

### Buttons

| Type | Look | Rule |
|---|---|---|
| Primary | Full width, at least 54px tall, `radius-full`, `ink` with white text | One per screen. Four words at most |
| Secondary | At least 50px tall, `radius-full`, 1.5px `line-strong` outline | Four words at most. On a bright card, outline and text are `ink` |
| Tertiary | Underlined 15px text, at least 44px tall | Small optional actions. Leave 16px (`space-16`) between it and the button above |
| Icon | 44 x 44px with a 20px icon | Always has a spoken label |
| Quiet pill | At least 44px tall, `radius-full`, `fill`, 15px, weight 600 | Leave out, Done and Skip |
| Rating | 92px tall, `radius-24`, `not-worth-it-fill` or `worth-it-fill`, with a cross or check in the corner | Screens 4.3 to 4.5, 5.4 and 6.1 to 6.3. Chosen (5.4): 3px `ink` edge and an `ink` corner. While a card is dragged, the one it moves toward grows by 6 to 8% |
| Banner | 72px tall, `sheen-worth-it`, an `ink` arrow on the right | Keep rating and Start rating. The whole banner is one button |
| All transactions | White card, 132px tall, with the bank picture | The whole card is one button. Don't connect it yet, see screen 5.1 |
| Switch | Two choices, 46px tall each, the chosen one `ink` with white text | Worth it or not, and Categories |
| Choice tile | 66px tall, `radius-22` | See below |
| Purchase row | At least 68px tall | The whole row is one button |
| Category on the ring | 44px, the 7-point shape. Tapped, it fills with `ink` | Always has a spoken label |
| On a picture | Pause, Back and Skip. `ink` at 8% on light purple, white at 55% on a bright color | Same sizes as Icon and Quiet pill |
| Large secondary | 54px tall, 20px bold, 2px `ink` edge | Only "Update my values" |

Every button has default, hover, focus, pressed and disabled states. Primary and secondary also have loading, which changes the label and sets `aria-busy`. The focus ring is 3px `ink`, 3px outside the button.

### Everything else

- **White card:** `surface`, `radius-24`, `raise-panel`. The dashboard is made of these. Small white pieces, such as the values, use `raise-piece`.
- **Review card:** `radius-32`, category color, `streak` on top. Category tag top left, category shape top right, and store, amount and date bottom left. It fills the space between the header and the rating buttons.
- **Rating buttons:** two large tiles, Not worth it and Worth it, 92px tall, `radius-24` and 12px apart, with a small Leave out pill below. See screen 4.3.
- **Progress bar:** in the menu row, after Back. 8px tall, `ink` on `track`. Setup and the first review have one bar for each step, 6px apart, with words such as "1 of 3". Later reviews have one continuous bar, because there is no set number of steps.
- **Purchase row:** icon tile, store, date and category, amount, a small rating icon, then an arrow. The whole row opens the purchase. See screens 5.1 and 5.4.
- **Empty list:** one short line on what will show up there. See screen 5.3.
- **Ring:** a full circle that shows the worth-it rate by category. Always flat. See screen 5.1.
- **Banner:** the main action on the dashboard. `sheen-worth-it` with `streak-banner`. It sits under the two money cards and above All transactions. See screen 5.1.
- **Choice tile:** 66px tall, `radius-22`, `line-tile` edge. A picked one has a 2.5px `ink` edge and an `ink` check on its top right corner. See screens 2.1 and 2.2.
- **Money card:** a white card with `number-small` and a small rating icon with its label. See screen 5.1.
- **Detail rows:** label on the left, value on the right, `line` between them. See screen 5.4.
- **Sheet:** rises from the bottom over a dark overlay, with rounded top corners and a close button.
- **Icons:** 24px grid, 2px line, rounded ends. The ones in the pictures are placeholders.
- **Category shapes:** a circle with a wavy edge, one for each category. Never a plain square or circle. On the dashboard ring and list, every category uses the same wavy shape with 7 points. Use `categoryShape` and `CATEGORY_SHAPES` in `helpers.js`.
- **Sheen:** a two-color gradient at 135deg, with a soft white diagonal streak at 112deg on top. For the banner, rating buttons, review cards, pictures and the top of Purchase details, where it uses `streak-tint`. Never on white cards or rows. Small icons, checks and crosses use the quieter `streak-soft`.

## Motion

Every animation, with its length, delay, curve and reduced motion rule, is in `design-reference/animations.md`.

1. Motion follows an action: a swipe, a rating, or opening a screen.
2. Anything that moves by itself for more than 5 seconds needs a 44px pause and play button (WCAG 2.2, 2.2.2). That covers the three intro screens and importing. The endings (4.6, 6.4, 6.5 and 6.6) have Skip instead. The choice carries across the intro screens.
3. Animate only transform and opacity, with no exceptions for masks, filters or blurs. The circle that opens setup, and opens and closes the finish, uses `clip-path`, once each.
4. Default curve: `ease-settle`. The other curves and lengths are in the tokens.
5. A new card's shape pops in: scale 0.4 to 1.1 to 1, rotate -40 to 6 to 0 degrees, over `time-enter`. It then swells to 1.05 and back twice, and stops.
6. While dragging, the shape follows the finger. Use `shapeTransform` in `helpers.js`.
7. On release, `ratingFromDrag` in `helpers.js` decides the rating. A short drag springs back.
8. The last rating can be undone with Back.

## Data

1. One main number on each screen, with a plain label.
2. Totals add up: worth it + not worth it = rated. Left-out purchases, unrated purchases, pending purchases and refunds are in no total, and are not listed under it.
3. Pending purchases are never in a total. Show them in gray, and separately as "+ $72.00 pending".
4. Refunds show a plus sign and are never put up for review.
5. Cents in lists and on the dashboard, including its money cards and ring. Other headline numbers follow their screen's picture. Digits line up (`tabular-nums`).
6. Stats show from the first rating. They don't say how many ratings they rest on.
7. The worth-it rate is by amount: money rated worth it, divided by money rated. Left-out purchases count in neither.

## Voice

Plain, warm and never scolding. Say "you'd happily spend again", not "wasted" or "bad". An error says what happened, what is safe, and what to do next.

## Plaid's window

Plaid supplies its own window. Don't build or restyle it, and never ask for a bank login in this app.
