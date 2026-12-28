# Design Document

## Overview

Onboarding is two screens of tiles. Today they are `Screen05` (values, asked first, up to five) and `Screen06` (13 spending types, none picked at first), each with its own markup and CSS, a "Step N of 3" tag, and an edit mode that uses a "Save" button and a close button. The new design (screens 2.1 and 2.2) asks spending types first, then rewards, with no limit, 24 and 12 tiles, and a progress bar in the menu row. Changing the answers from the dashboard (Requirement 6) is benched as future scope, and an unfinished onboarding starts the experience over when the app next opens (Requirement 10.6).

This design keeps the two screens thin and moves the rules into a small pure module so they can be property-tested:

1. **One shared screen, two configurations.** `PicksScreen` draws the menu row, heading, text, tile list, message line and button. Two tables (`ONBOARDING_SCREENS["2.1"]` and `["2.2"]`) give each screen its words, tiles, and where Next and Back go. The two old screens, their CSS and the `Tag` step tag are deleted.
2. **Pick rules in a pure module** (`src/setup/onboardingPicks.ts`): starting picks, toggling with no limit, the count line, what the main button does, and the start-over rule.
3. **The choice tile is the design-system part.** It gets two small changes: it can draw a Reward (which is not a category), and it matches the reference page's drawing and 0.35s transition.
4. **Twenty-four categories, not 13.** The category list grows by 11 ids so every spending type can be drawn and saved.
5. **Ids and order change.** `"05"` and `"06"` become `"2.2"` and `"2.1"`, and the start-screen rule asks spending types first.
6. **Start over when left.** Picks are written to the record only on Next. When the app opens and the record shows onboarding is not finished, it clears the intro flag and the picks, keeps the pause choice, and opens 1.1.

### Key decisions

| Decision | Why |
|---|---|
| The screen holds the shown picks in its own state, seeded once when it opens, and keeps a copy in `visitPicks` (memory only) on every tap. It writes them to the record only on Next. | Requirement 10.7. The record then shows onboarding as finished only after Next on 2.2, so the start-over check needs no new field. The memory copy keeps picks across Back for the visit (Requirement 5.8), and a reload drops it. |
| "Finished" is read from the record: both `spendingTypes` and `values` are not empty. | 2.2's Next needs at least one pick, and 2.1 is written before 2.2. A record saved by the old order (values first) with no spending types also counts as unfinished. |
| The start-over check runs once, when the record is loaded. | Requirement 10.6. The owner's answer: checking on open is more reliable than catching the moment someone closes the tab. |
| The Default_Types are shown, not saved, until a person goes Next. | Nothing is picked on someone's behalf out of sight. |
| The main button is never disabled when nothing is picked. | Requirement 4.3. A disabled button can't say why. The button shows the message and the screen announces it. |
| One pure function decides what the main button does (`mainButton`). | Requirements 4.1, 5.4 and 5.5 are one rule: no picks means stay and show the message, any picks means go on. A pure function can be property-tested. |
| The opening circle and rising tiles run only when a one-time arrival flag is set by the introduction's Launch. | Requirement 9.2. Skip and Back must show the tiles in place. A flag set by the Launch is the one place that knows. |
| New category ids follow the token names (`fast-food`, `home-goods`, `gifts`). | `categoryToken(id)` builds `--category-<id>`, so the id and token match with no extra table. |

## Architecture

```mermaid
stateDiagram-v2
    [*] --> S2_1: from 1.3 or Skip
    S2_1 --> S2_2: Next, at least one pick
    S2_1 --> S1_3: Back
    S2_1 --> S2_1: Next, none picked (show message)
    S2_2 --> S3_1: Next, at least one pick
    S2_2 --> S2_1: Back
    S2_2 --> S2_2: Next, none picked (show message)
    S3_1 --> [*]
```

On open, before any screen is chosen:

```mermaid
flowchart LR
    L[Load Setup_Record] --> F{spendingTypes and values both not empty?}
    F -->|yes| R[startScreen as usual]
    F -->|no| C[startOverIfUnfinished: introDone false, picks cleared, motionPaused kept] --> S11[Screen 1.1]
```

```mermaid
flowchart LR
    P[onboardingPicks - pure] --> S[PicksScreen]
    T[ONBOARDING_SCREENS tables] --> S
    S -->|every tap| V[visitPicks: memory only]
    S -->|Next| Rec[Setup record: spendingTypes or values]
    DS[Design-system parts: MenuRow, ProgressBar, ChoiceTile, buttons] --> S
    A[arrival flag, set by the intro Launch] --> S
```

## Components and Interfaces

### `onboardingPicks` (new, `src/setup/onboardingPicks.ts`)

```ts
export type OnboardingScreenId = "2.1" | "2.2";

/** The 24 spending types in the order of screen 2.1, and the first 12 of them. */
export const SPENDING_TYPES: ReadonlyArray<{ id: string; label: string }>;
export const DEFAULT_TYPE_IDS: readonly string[]; // first 12 ids

/** The 12 rewards in the order of screen 2.2. */
export const REWARDS: ReadonlyArray<{ id: string; label: string }>;

/** The picks to show when a screen opens: this visit's picks, else the record's, else the defaults (2.1) or none (2.2). */
export function startingPicks(rec: SetupRecord, screen: OnboardingScreenId, visit?: readonly string[]): string[];

/** Toggle with no limit. Reuses `togglePick(picked, id, null)` from `picks.ts`. */
export function togglePicks(picked: string[], id: string): string[];

/** The line above the button on 2.2: "N picked", or "Pick as many as you like" when none. */
export function pickLine(count: number): string;

/** What the main button does. Pure. */
export type MainButtonResult = { kind: "stay" } | { kind: "advance"; picks: string[] };
export function mainButton(picks: string[]): MainButtonResult;

/** Write picks to the record. Changes only the screen's own field. Called on Next only. */
export function writePicks(rec: SetupRecord, screen: OnboardingScreenId, picks: string[]): SetupRecord;

/** True when both spendingTypes and values are not empty. */
export function onboardingFinished(rec: SetupRecord): boolean;
```

`startOverIfUnfinished(rec: SetupRecord): SetupRecord` goes in `src/setup/record.ts`, beside `clearIntroForStartOver`, which it reuses. When `onboardingFinished(rec)` is false it returns the record with `introDone: false`, `spendingTypes: []` and `values: []`, and every other field, including `motionPaused`, unchanged. When it is true it returns the record unchanged. The shell calls it once, on the record it loads, before `startScreen`.

`visitPicks` (new, `src/setup/visitPicks.ts`) is a module-level map from screen to picks, kept in memory only, with `getVisitPicks(screen)`, `setVisitPicks(screen, picks)` and `clearVisitPicks()`. A reload resets it.

`resetOnboardingMemory()` (in `src/setup/visitPicks.ts`) calls `clearVisitPicks()` and `clearArrival()`. "Delete everything" resets the app without a page reload (`ResetAppContext` in `App.tsx` remounts `AppBody`), so module-level memory survives it. The reset callback in `App.tsx` calls `resetOnboardingMemory()`, and so does the start-over check on load (Requirement 10.8).

`SPENDING_TYPES` replaces the 13-item list in `picks.ts`. `REWARDS` replaces `VALUE_TILES`. `MAX_VALUES` is removed from `picks.ts` and `record.ts`. `togglePick` and `canAdvance` stay.

### `PicksScreen` (new, `src/screens/setup/PicksScreen.tsx`)

```ts
export interface PicksScreenProps extends SetupScreenProps {
  screen: OnboardingScreenId;
}
```

- `useState(() => startingPicks(record, screen, getVisitPicks(screen)))`. Each tap calls `togglePicks`, sets the state and calls `setVisitPicks(screen, next)`. The record is not written. The main button calls `mainButton(picks)`: `stay` shows the message, `advance` calls `updateRecord((r) => writePicks(r, screen, picks))` and `navigate(next)`. Back calls `navigate(back)` and keeps the visit picks.
- Layout (top to bottom): `MenuRow` (Back, then the `ProgressBar` with 3 steps), `<h1>`, supporting text, the scrolling list, the message line (a `role="alert"` message, or on 2.2 the polite `N picked` line), and the primary button. Focus moves to the heading when the screen opens (design-system 7.3).
- The list is `ul` with `li` per tile, in a container with `flex: 1; min-height: 0; overflow-y: auto`, padding 12px 10px 28px, margin -4px -10px -12px (so a check that hangs 8px over the edge is not clipped), and `mask-image` with a 28px fade, copied from the reference pages. The mask's color stops are the one allowed color literal (design-system Requirement 1.8).
- Tile list items carry `--tile-index` so the rising delay can be computed for all 24.

`ONBOARDING_SCREENS`:

| | 2.1 | 2.2 |
|---|---|---|
| Heading | Which of these feel like a choice? | What feels the most rewarding? |
| Text | This is your discretionary spending: things you buy by choice. We picked the usual ones, so add or remove any you like. | Pick anything you’re glad to spend on. |
| Tiles | 24 spending types | 12 rewards |
| Progress | Step 1 of 3, "1 of 3" | Step 2 of 3, "2 of 3" |
| Next goes to | 2.2 | 3.1 |
| Back goes to | 1.3 | 2.1 |
| Line above the button | None | `pickLine(count)` |

### Choice tile (changed, `src/ui/ChoiceTile.tsx`)

The part exists in the design system and both screens use it, with these changes found when it was compared with the reference pages:

| Gap | Today | Reference page |
|---|---|---|
| Source of the drawing | `category` only. A Reward is not a category | Props: `category`, or `look: { shape, color, icon }`. Exactly one is given |
| Picked and unpicked transition | `--time-press` (0.15s), `--ease-settle` | 0.35s, `cubic-bezier(0.3, 1.6, 0.5, 1)` (`animations.md` section 2) |
| Shape gloss | `CategoryShape` stops at .95 and .32 | Tile stops at .6 and 0 |
| Icon size in the shape | `translate(29 29) scale(1.75)` | `translate(23 23) scale(2.25)` in a 100 viewBox, 40px |
| Faded state | `faded` prop exists | Not used here. Nothing fades (Requirement 3.3) |

`TileShape` (new, `src/ui/TileShape.tsx`) draws the tile's shape and icon from `{ shape, color, icon }`. `ChoiceTile` uses it for both categories and rewards. `CategoryShape` is left alone, because the review card and the ring still use it.

The reference page's curve and duration are new values to be written as tokens or kept as named animation values. Design-system Requirement 10.3 says to use an existing token if one matches. None does (`--ease-settle` is a different curve), so task 4.1 adds `--ease-tile-grow` and `--time-tile-grow` to `tokens.css`, with a comment, and lists them for the owner.

### Rewards' look

Each Reward uses a shape key, a color and an icon, copied from the 2.2 page:

| Reward | Shape | Color | Icon |
|---|---|---|---|
| Home | other | `--brand-violet` | housing |
| Good food | dining | `--category-dining` | dining |
| Getting around | rides | `--category-rides` | rides |
| Health | other | `--category-health` | health |
| Entertainment | coffee | `--category-coffee` | entertainment |
| Technology | dining | `--brand-sky` | technology |
| Travel | other | `--category-travel` | travel |
| Style | shopping | `--category-shopping` | shopping |
| Learning | rides | `--reward-learning` (new token, value `#B9A8FF`) | learning |
| Friends and family | coffee | `--category-coffee` | friends-and-family |
| Giving | dining | `--category-going-out` | gift |
| Savings | shopping | `--category-rides` | savings |

The table lives in `src/screens/setup/rewardLook.ts`. The reward icons that no category uses (`entertainment`, `technology`, `friends-and-family`, `savings`) go in a new `REWARD_ICON_PATHS` in `src/ui/icons.tsx`, copied from the 2.2 page's sprite.

### Categories (changed, `src/domain/categories.ts`, `src/ui/icons.tsx`)

Eleven ids are added to `LABELS`, `CATEGORY_ICON_PATHS` and `categoryShapeKey` (all default to the `other` shape, as the 2.1 page draws them):

| Id | Name | Token | Icon on the 2.1 page |
|---|---|---|---|
| `fast-food` | Fast food | `--category-fast-food` | `icon-fast-food` |
| `clothes` | Clothes | `--category-clothes` | `icon-clothes` |
| `electronics` | Electronics | `--category-electronics` | `icon-electronics` |
| `books` | Books | `--category-books` | `icon-learning` |
| `games` | Games | `--category-games` | `icon-games` |
| `gifts` | Gifts and giving | `--category-gifts` | `icon-gift` |
| `home-goods` | Home goods | `--category-home-goods` | `icon-home-goods` |
| `personal-care` | Personal care | `--category-personal-care` | `icon-personal-care` |
| `fitness` | Fitness | `--category-fitness` | `icon-fitness` |
| `pets` | Pets | `--category-pets` | `icon-pets` |
| `gas-and-parking` | Gas and parking | `--category-gas-and-parking` | `icon-gas-and-parking` |

The existing 13 entries are not touched (Requirement 8.6). The comment "the 13 categories" becomes "the 24 categories". `DISCRETIONARY` (the old fixed fallback set) is unchanged. A person's picks decide the review set through `discretionaryFromSetup`.

**Plaid mapping and the masking gate.** The masking gate sends an empty category when the id is not one of the app's ids (Foundations Requirement 6.9). Adding the ids to `LABELS` makes them valid there. Mapping Plaid's categories to them, and giving the sample data some, is not part of this spec (open question 3, handoffs row 30).

### Screen ids, routing and the shell (changed)

| File | Change |
|---|---|
| `src/screens/setup/types.ts` | `"05"` and `"06"` become `"2.1"` and `"2.2"` in `SetupScreenId` and `SETUP_SCREEN_IDS` |
| `src/screens/setup/registry.ts` | `"2.1"` and `"2.2"` map to two small wrappers over `PicksScreen`. `Screen05` and `Screen06` are deleted |
| `src/setup/route.ts` | `ScreenId` uses `"2.1"` and `"2.2"`. `startScreen` returns `"2.1"` when there are no spending types and `"2.2"` when there are types but no values (the old order was values first). After `startOverIfUnfinished` has run on load, these two cases only happen within a visit |
| `src/screens/setup/IntroScene.tsx` | Calls `markArrivalFromLaunch()` when the Launch ran, then `navigate("2.1")` in place of `navigate("05")` (handoffs row 29) |
| `src/screens/setup/Screen07.tsx` | Back goes to `"2.2"` in place of `"06"` |
| `src/App.tsx` | Runs `startOverIfUnfinished` on the loaded record before `startScreen`. `editScreen` and the edit wiring for `"05"` and `"06"` are removed (Requirement 6 is benched) |
| `src/screens/SettingsSheet.tsx` | The rows for spending types and values are hidden until Requirement 6 comes back (handoffs row 32) |

### Opening motion (new, `src/setup/arrival.ts`)

```ts
export function markArrivalFromLaunch(): void;   // called by the intro after the Launch
export function peekArrivalFromLaunch(): boolean; // read without clearing
export function clearArrival(): void;
```

`PicksScreen` for 2.1 reads `peekArrivalFromLaunch()` in a `useState` initializer and calls `clearArrival()` in an effect. Reading in the initializer and clearing in an effect keeps React's double-render in development from losing the flag. A stale flag (the person pressed Back from 2.2 and came again) is cleared on the first mount, and a reload resets the module, so it never replays.

When the flag is set and Reduced_Motion is off, the container gets `is-arriving`. `motion.css` already defines `circle-reveal` and `tile-rise` and an `.is-arriving` rule, but it times `tile-rise` only for the first 12 tiles with `nth-of-type`, and only for `.value-tile`. 2.1 has 24 tiles. So `onboarding.css` adds one rule for `.is-arriving .choice-tile`: `animation: tile-rise var(--time-tile-rise) var(--ease-tile-rise) backwards` and `animation-delay: calc(0.18s + var(--tile-index) * 0.035s)`, which reproduces `animations.md` for any number of tiles. (The owner has approved edits to `motion.css` before, but a rule in `onboarding.css` avoids touching the owner's file. Tokens for the length and curve are added in task 4.1 only if no token matches, per design-system Requirement 10.3.)

### Reduced motion

The existing `reduced-motion.css` turns off animations and transitions. The finished state is the default state (tiles in place, no clip), so nothing else is needed. Picked tiles keep their outline, check and 3% size, because those are styles, not animations.

### Known gaps between the live code and the new design

| Gap | Today | New |
|---|---|---|
| Order | Values first (05), spending second (06) | Spending first (2.1), rewards second (2.2) |
| Spending types | 13, none picked at first | 24, first 12 picked at first |
| Reward limit | 5, extra tiles fade and are disabled | None, nothing fades |
| Step words | A "Step N of 3" `Tag` above the heading | `ProgressBar` in the menu row, "N of 3" |
| Buttons | "Next, pick spending", "Next, bring in purchases", "Save" | "Next" and "Done" |
| Nothing picked | Button disabled | Button enabled, shows "Pick at least one to keep going" as an alert |
| Edit mode | Draft, "Save", close button (cross), opened from the Settings sheet | Removed. Benched as future scope (Requirement 6) |
| Saving picks | On every tap | On Next only. A partial onboarding is started over on the next open |
| Tile | Own `.value-tile` and `.spend-card` styles | The shared `ChoiceTile` |
| Record check | `values.length > 5` makes a record invalid | Up to 12 values accepted |

## Data Models

The Setup_Record keeps its shape and version. Two things change:

| Field | Before | After |
|---|---|---|
| `values` | At most 5 unique ids, from the 12 value tiles | At most 12 unique ids. `MAX_VALUES` is removed, and `deserializeSetup` only checks unique strings and a length of 12 or fewer |
| `spendingTypes` | Unique ids, from the original 13 | Unique ids, from the 24. Old records keep loading |

No migration is needed. A record with five values or the old 13 ids is valid under the new rules. Rewards keep their existing ids (`home`, `good-food`, `getting-around`, `health`, `entertainment`, `technology`, `travel`, `style`, `learning`, `friends-and-family`, `giving`, `savings`).

`writePicks(rec, "2.1", picks)` sets `spendingTypes`, and `writePicks(rec, "2.2", picks)` sets `values`. Nothing else in the record changes. `startOverIfUnfinished` is the only other writer this spec adds, and it changes only `introDone`, `spendingTypes` and `values`.

## Correctness Properties

*A property is a statement that should hold for every valid input. These properties test the pure module `onboardingPicks`, the record and the start-over rule. What the screens look like, and where they open from, are covered by the example tests in the Testing Strategy.*

### Property 1: Toggling flips one id, with no limit and no duplicates

*For any* list of picked ids with no duplicates and any id from the screen's tile list, `togglePicks` returns a list with no duplicates, in which that id is present if and only if it was absent before, and every other id is as it was. The list is never refused, whatever its length, including when all tiles are picked.

**Validates: Requirements 1.6, 3.1, 3.2, 3.3, 3.4**

### Property 2: A screen starts with the saved picks, or the defaults

*For any* setup record and no visit picks, `startingPicks(rec, "2.1")` returns the record's `spendingTypes` that are in the 24-tile list when the record has at least one spending type, and otherwise returns exactly the 12 Default_Types. When visit picks are given, they are returned in place of the record's, filtered the same way. `startingPicks(rec, "2.2")` returns the record's `values` that are in the 12-tile list, which is empty when there are none. In every case the result has no duplicates and contains only ids from that screen's tile list. For a record whose picks are all valid ids, the result equals the saved picks.

**Validates: Requirements 1.4, 1.5, 2.3, 2.4, 5.8**

### Property 3: The line above the button follows the count

*For any* count from 0 to 12, `pickLine(count)` is "Pick as many as you like" when the count is 0, and is the count followed by " picked" otherwise.

**Validates: Requirements 4.5, 4.6**

### Property 4: The main button stays with no picks and advances with any

*For any* list of picks, `mainButton` returns `stay` when the list is empty, and `advance` with exactly those picks when it is not.

**Validates: Requirements 4.1, 5.4, 5.5**

### Property 5: Writing picks changes only the screen's own field

*For any* setup record, any screen and any list of valid, unique picks, `writePicks` returns a record that differs from the original only in that screen's field (`spendingTypes` for 2.1, `values` for 2.2).

**Validates: Requirements 10.2**

### Property 6: Benched with Requirement 6

The edit-mode property comes back with Requirement 6. The number is kept so the others don't move.

### Property 7: A setup record round-trips, including 0 to 12 values

*For any* valid setup record, with up to 12 unique value ids and any unique spending-type ids, `deserializeSetup(serializeSetup(rec))` equals `rec`. A record saved with up to five values and the original 13 ids loads unchanged.

**Validates: Requirements 10.3, 10.4**

### Property 8: Benched with Requirement 6

Saving spending types from the dashboard comes back with Requirement 6. The number is kept so the others don't move.

### Property 9: An unfinished onboarding starts over, and a finished one is left alone

*For any* setup record, `startOverIfUnfinished` returns the record unchanged when both `spendingTypes` and `values` are not empty. Otherwise it returns a record with `introDone` false, empty `spendingTypes` and `values`, and every other field, including `motionPaused`, equal to the input, and `startScreen` on it returns `"1.1"`. Running it twice gives the same result as running it once.

**Validates: Requirements 10.6, 10.7**

## Error Handling

- **Storage is unavailable.** The record lives in memory for the visit, as today. Back still keeps picks, and a reload starts over.
- **The page is closed or reloaded partway through.** Nothing about it needs catching. The record has no finished onboarding, so the next open starts over.
- **A saved pick is an id the screen doesn't know** (an older version, or damage). `startingPicks` drops ids that are not in the screen's tile list, so the screen never shows a tile it can't draw. A record that is not valid at all loads as empty, as today.
- **A double tap on the main button.** `navigate` is idempotent for the same target, and `writePicks` writes the same picks twice.
- **Reduced motion changes while the screen is open.** The existing hook and `reduced-motion.css` switch without a reload.
- **The arrival flag is stale.** It is cleared on the first mount, so it can't replay on a later visit.
- **A category id with no icon or token.** `categoryIconPath` and `categoryToken` already fall back to the "needs a category" look. A test checks all 24 ids have their own, so the fallback never shows on these screens.
- **The list is shorter than the screen** (a tall phone). The list simply doesn't scroll, and the fade is drawn only where there is more to see.

## Testing Strategy

Property tests use `fast-check` with vitest, at least 100 iterations each, and are tagged `Feature: onboarding, Property N: <title>`. The pure module takes no timers or DOM.

| Requirement | Test | Kind |
|---|---|---|
| 1.4, 1.5, 2.3, 2.4, 5.8 | Property 2 | Property |
| 1.6, 3.1 to 3.4 | Property 1 | Property |
| 4.5, 4.6 | Property 3 | Property |
| 4.1, 5.4, 5.5 | Property 4 | Property |
| 10.2 | Property 5 | Property |
| 10.3, 10.4 | Property 7 | Property |
| 10.6, 10.7 | Property 9 | Property |
| 1.1 to 1.3, 2.1, 2.2 | Render each screen and compare words and tile names and order with `ONBOARDING_SCREENS` | Example |
| 1.7, 8.1, 8.3, 8.5, 8.6 | For all 24 spending types and 12 rewards: label, icon path, shape, and a defined, distinct, non-gray color. The old 13 ids, names and tokens are unchanged | Example |
| 2.5, 2.6, 3.5 to 3.7, 8.2 | Tile conformance (design-system part test): picked and unpicked look, `aria-pressed`, check, 1.03 scale, no faded class. No calculation or total on 2.2 | Example |
| 4.2 to 4.4, 4.7 | Render with no picks, press the button, check the message, `role="alert"`, the enabled button, that the message goes on the next pick, and that it replaces the 2.2 line | Example |
| 5.1 to 5.3, 5.6, 5.7, 5.9 | Progress bar steps and words and `aria-label`, no step tag, and the `navigate` target for Next and Back on each screen | Example |
| 10.6, 10.7 | Leave on 2.1 and on 2.2 (unmount and reload the record): the app opens on 1.1 with the defaults, the pause choice kept. Tapping tiles writes nothing until Next. A finished record opens where it did | Example |
| 7.1 to 7.5, 7.7 | Style and DOM checks: order, two columns, 66px, 14px, scroll container, mask, padding that leaves room for the check | Example |
| 7.6, 8.4 | `npm run visual` at 320, 390 and 430 widths for wrapping and sideways scroll. Text contrast through the design-system color test with the tile pairs added | Visual and example |
| 9.1 to 9.6 | `animations.md` is read, and the names, lengths, delays and curves are compared. The arrival flag decides `is-arriving`. Reduced motion shows the finished state | Example |
| 10.1 | A scan of `src/` finds no `"05"` or `"06"` screen id | Example |
| 10.5 | No input element, no network call | Example |
| 11.1 to 11.7 | Per screen: focus on the heading, Enter and Space on tiles, spoken labels, `aria-hidden` on drawings, DOM order | Example |
| 12.1 to 12.6 | Drawing comparison against the reference pages, and `npm run visual` for 2.1 (defaults picked) and 2.2 (Good food, Entertainment, Learning picked) | Example and visual |


### Items for the owner to confirm

All four earlier questions are resolved (see the requirements): Back keeps its label "Back", Learning gets a new token `--reward-learning`, the Plaid mapping stays with Connect with Plaid, and the visual check reuses Welcome's method.

1. **New tokens.** `--reward-learning` (`#B9A8FF`) is added to `tokens.css` with a comment. The tile's 0.35s growth time and `cubic-bezier(0.3, 1.6, 0.5, 1)` curve match no existing token. The design adds `--time-tile-grow` and `--ease-tile-grow`, and the rise of the tiles `--time-tile-rise` and `--ease-tile-rise` only if the existing tokens don't fit. This is listed here for the owner, as design-system Requirement 10.3 asks.
