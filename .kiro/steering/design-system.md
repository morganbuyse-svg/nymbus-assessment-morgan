---
inclusion: always
---

# Design system

The rules every screen follows. Values live in one place, the tokens file, so this page names tokens and doesn't repeat their values.

- Tokens: #[[file:design-reference/tokens.css]]
- What each screen says and does: `design-reference/screens.md`. Read the section for the screen you are building.
- Animations: `design-reference/motion.css`. Maths: `design-reference/helpers.js`. Sample purchases: `design-reference/sample-data.json`.
- Pictures: `design-reference/screens/` and `design-reference/system/`.

The feel is white, clean and vibrant, with chunky, rounded, glossy shapes. It rewards people and never scolds them.

## Always

1. Use tokens for color, type, spacing, corners, shadows and motion. No one-off values.
2. Every swipe or drag also has a button and an arrow key.
3. Tap targets are at least 44px.
4. Color never works alone. Pair it with an icon, a label or a number.
5. No red. "Not worth it" is lavender, so it doesn't read as an error.
6. Text reaches at least 4.5 to 1 contrast in every state.
7. With reduced motion on, each screen shows its finished state straight away and nothing is lost.
8. Accounts appear only as ••42.

## Layout

- Mobile first, 390 x 844. **One screen layout, shared by every screen:** 20px side margins, 24px from a picture to the text below it, 40px under the last button, and one heading size, `heading-1`. Set these once in the layout, never screen by screen.
- Every screen and sheet is built in this order:
  1. **Menu row**, 56px tall. Back is on the left. Close, skip, pause or manage are on the right. Keep the space even when it is empty.
  2. **Tag**, such as "1 of 5". Always above the heading, never below or beside it. Setup steps have no tag: their progress bar sits in the menu row.
  3. **Heading**
  4. **Supporting text**, if needed
- On picture screens, the menu row sits over the picture with translucent white buttons. The tag and heading go below the picture.
- Pictures come in four heights, and every screen in a group uses the same one: `picture-full`, `picture-poster`, `picture-xl`, `picture-standard`. All but full have `radius-36` bottom corners.

## Components

Pictures of all of these are in `design-reference/system/`.

### Buttons

| Type | Look | Rule |
|---|---|---|
| Primary | Full width, at least 54px tall, `radius-full`, `ink` with white text | One per screen. Four words at most |
| Secondary | At least 50px tall, `radius-full`, 1.5px `line-strong` outline | Four words at most. On a bright card, outline and text are `ink` |
| Tertiary | Underlined 15px text, at least 44px tall | Small optional actions. Leave 16px (`space-16`) between it and the button above |
| Icon | 44 x 44px with a 20px icon | Always has a spoken label |

Every button has default, hover, focus, pressed and disabled states. Primary and secondary also have loading, which changes the label and sets `aria-busy`. The focus ring is 3px `ink`, 3px outside the button.

### Everything else

- **Tag:** `radius-full`, 15px, weight 600, 4px by 14px padding, `sheen-worth-it`.
- **Review card:** `radius-32`, category color, `streak` on top. Category tag top left, category shape top right, and store, amount and date bottom left. It fills the space between the header and the rating buttons.
- **Rating buttons:** two large tiles, Not worth it and Worth it, 92px tall and 12px apart, with a small Leave out pill below. See screen 10.
- **Progress bar:** one bar for each step, 8px tall, 6px apart. `ink` for finished and current steps, `track` for the rest. Always with words, such as "1 of 3".
- **Purchase row:** icon tile, store, date and category, amount, a small rating icon, then an arrow. The whole row opens the purchase. See screens 12 and 31.
- **Empty table:** gray placeholder rows in the shape of the list, a short heading, one line on what comes next, and at most one button. Every list has one. See screen 29.
- **Gauge:** a half circle that shows the worth-it rate. See screen 12.
- **Panel:** `surface`, `radius-22`, no shadow.
- **Sheet:** rises from the bottom over a dark overlay, with rounded top corners and a close button.
- **Icons:** 24px grid, 2px line, rounded ends. The ones in the pictures are placeholders.
- **Category shapes:** a circle with a wavy edge, one for each category. Use `categoryShape` and `CATEGORY_SHAPES` in `helpers.js`.
- **Sheen:** a two-color gradient at 135deg, with a soft white diagonal streak at 112deg on top. For tags, rating buttons, review cards and pictures. Never on panels or rows.

## Motion

1. Motion follows an action: a swipe, a rating, or opening a screen.
2. Anything that moves by itself for more than 5 seconds needs a 44px pause and play button (WCAG 2.2, 2.2.2). That covers the three intro screens and importing. The choice carries across the intro screens.
3. Animate only transform and opacity, with no exceptions for masks, filters or blurs. The circle that opens setup, and opens and closes the finish, uses `clip-path`, once each.
4. Default curve: `ease-settle`. The other curves and lengths are in the tokens.
5. A new card's shape pops in: scale 0.4 to 1.1 to 1, rotate -40 to 6 to 0 degrees, over `time-enter`. It then swells to 1.05 and back twice, and stops.
6. While dragging, the shape follows the finger. Use `shapeTransform` in `helpers.js`.
7. On release, `ratingFromDrag` in `helpers.js` decides the rating. A short drag springs back.
8. The last rating can be undone.

## Data

1. One main number on each screen, with a plain label.
2. Totals add up: discretionary + not on your list + needs a category - refunds = everything. Whatever is left out of a total is listed under it with the reason.
3. Pending purchases are never in a total. Show them in gray, and separately as "+ $72.00 pending".
4. Refunds show a plus sign and are never put up for review.
5. Cents in lists, whole dollars in headline numbers. Digits line up (`tabular-nums`).
6. Stats show from the first rating, and always say how many ratings they rest on, such as "From 3 ratings".
7. The worth-it rate is by amount: money rated worth it, divided by money rated. Left-out purchases count in neither.

## Voice

Plain, warm and never scolding. Say "you'd happily spend again", not "wasted" or "bad". An error says what happened, what is safe, and what to do next.

## Plaid's window

Plaid supplies its own window. Don't build or restyle it, and never ask for a bank login in this app.
