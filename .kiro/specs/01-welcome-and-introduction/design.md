# Design Document

## Overview

The introduction is built today as one component, `IntroScene` (`src/screens/setup/IntroScene.tsx`), that stays mounted across four steps so the ring of cards never restarts. The new design has three screens (1.1, 1.2 and 1.3), new words on two of them, and a final screen that is the old screen 04. This design keeps the one-scene idea and changes four things:

1. **Three screens, not four.** The old second and third steps become 1.2 ("How it works") and the old fourth step becomes 1.3 ("Why it helps"). The retired old screen 03 and its animations go.
2. **The navigation rules move into a small pure reducer**, so the rules that matter (first tap wins, no double steps, finish once, pause independent of position) can be tested with property tests, not just clicked through.
3. **The animations follow `design-reference/animations.md` by name.** Today the ring's speed and angle are hand-coded, and five named animations in `motion.css` are not used at all.
4. **The shared parts come from the design system:** menu row, icon button, quiet pill and primary button.

The record the intro writes does not change. It holds `introDone` and `motionPaused`, and nothing else.

### Key decisions

| Decision | Why |
|---|---|
| One mounted `IntroScene`, three steps. | The ring and the blue card must carry across screens without a restart (Requirement 3.1). A new component per screen would remount it. |
| A pure `introReducer` holds step, phase and lock state. The component only renders and sends events. | Requirements 1.6, 2.2, 7.2 to 7.4 are rules about sequences of taps. A reducer can be property-tested without a browser. |
| Screen ids change from `"01"`, `"02"`, `"03"`, `"04"` to `"1.1"`, `"1.2"`, `"1.3"`. | The specs, the pictures and `screens.md` use the new numbers. Other screens keep their old ids until their own spec renames them. |
| A short lock after each move ignores further forward and back taps. | Requirement 7.4. The same button sits in the same place on each screen, so a double tap would otherwise skip a screen. |
| The animations table is copied from `animations.md`, and a test reads that file and compares. | One source of truth. If the doc changes, the test fails and shows what to update. |
| The pause button is the shared icon button. The inline copy in `IntroScene` and the separate `PauseButton` for screens 4.1 and 4.2 become one part. | Two copies of the same button drift apart. |

## Architecture

```mermaid
stateDiagram-v2
    [*] --> S1_1
    S1_1 --> S1_2: forward
    S1_2 --> S1_3: forward
    S1_2 --> S1_1: back
    S1_3 --> S1_2: back
    S1_3 --> Launching: forward (Let's go), motion on
    S1_3 --> Done: forward (Let's go), reduced motion
    Launching --> Done: launch ends
    S1_1 --> Done: skip
    S1_2 --> Done: skip
    S1_3 --> Done: skip
    Done --> [*]: finish, then screen 2.1
```

While in `Launching`, forward, back and skip are ignored (first tap wins). The pause toggle works in every state and is not part of the diagram.

```mermaid
flowchart LR
    R[introReducer - pure] --> C[IntroScene]
    C -->|effects: finish| Rec[Setup record: introDone]
    C -->|toggle| Rec2[Setup record: motionPaused]
    T[INTRO_COPY and INTRO_MOTION tables] --> C
    DS[Design-system parts] --> C
    A[animations.md] -. read by tests .-> T
```

## Components and Interfaces

### `introReducer` (new, `src/setup/introReducer.ts`)

```ts
export type IntroScreenId = "1.1" | "1.2" | "1.3";
export interface IntroState {
  screen: IntroScreenId;
  /** Reached by Back: show the finished picture with no replay. */
  still: boolean;
  phase: "idle" | "launching" | "done";
  /** Time before which forward and back taps are ignored. */
  lockedUntil: number;
  paused: boolean;
}
export type IntroEvent =
  | { t: "forward"; now: number }
  | { t: "back"; now: number }
  | { t: "skip" }
  | { t: "launch-end" }
  | { t: "toggle-pause" };
export type IntroEffect = { t: "finish" };
export const STEP_LOCK_MS = 400;
export function introReducer(
  state: IntroState,
  event: IntroEvent,
  ctx: { reduced: boolean },
): { state: IntroState; effects: IntroEffect[] };
```

Rules:
- `forward` on 1.1 or 1.2 moves one screen, sets `still: false`, and sets `lockedUntil` to `now + STEP_LOCK_MS`. On 1.3 it starts the launch (`phase: "launching"`), or with reduced motion finishes at once.
- `back` on 1.2 or 1.3 moves one screen back, sets `still: true`, and sets the lock. On 1.1 it does nothing.
- `forward` and `back` do nothing while `now < lockedUntil`, or while `phase` is not `idle`.
- `skip` finishes from `idle`, with no launch. It does nothing in other phases.
- `launch-end` finishes from `launching`.
- `toggle-pause` flips `paused` in every phase.
- `finish` is returned as an effect at most once, ever.

### `IntroScene` (changed)

- Takes the same `SetupScreenProps`. Holds `useReducer(introReducer)`. Starts at the screen its id names.
- Runs a timer for the launch (`time-launch`, about 950ms) and sends `launch-end`. Clears it on unmount, and never navigates after unmount.
- On the `finish` effect, writes `introDone: true` to the setup record and calls `navigate("2.1")`. Until Onboarding renames its ids, this call uses `"05"`.
- Writes `motionPaused` to the record on every toggle.
- Renders only the three screens. The old step 3 markup (`intro__pair`, `check-card-leave`, `cards-part-*`) and the old step 4 pair join (`cards-join-*`) are removed.
- Moves focus to the heading when the screen changes after a tap, as today.
- Renders a visually hidden polite live region. On a toggle, it says "Background motion paused" or "Background motion playing".

### Copy and labels (changed)

```ts
export const INTRO_COPY: Record<IntroScreenId, { heading: string; button: string; backLabel: string | null }> = {
  "1.1": { heading: "There’s so much in the world. What matters is what’s worth it to you.", button: "Get started", backLabel: null },
  "1.2": { heading: "Sort last week’s purchases by what was worth it to you.", button: "Show me how", backLabel: "Back to welcome" },
  "1.3": { heading: "Knowing what you value can change how you spend and live.", button: "Let’s go", backLabel: "Back to intro" },
};
```

The apostrophes are the typographic character (’), as the screens draw them.

### Screen ids and routing (changed)

| File | Change |
|---|---|
| `src/screens/setup/types.ts` | `SetupScreenId` drops `"01"` to `"04"` and adds `"1.1"`, `"1.2"`, `"1.3"`. `SETUP_SCREEN_IDS` follows. |
| `src/screens/setup/registry.ts` | `"1.1"`, `"1.2"` and `"1.3"` map to `IntroScreen`. |
| `src/setup/route.ts` | `ScreenId` uses `"1.1"` where it used `"01"`, and `startScreen` returns `"1.1"` when `introDone` is false. |
| `src/screens/setup/Screen01.tsx` to `Screen04.tsx` | Deleted. They are 7-line wrappers, and the registry already renders all four through `IntroScreen`. |

### Animations (changed)

`INTRO_MOTION` is a table in code that lists, for each screen, the animation name, length, delay and curve from `design-reference/animations.md`. `IntroScene` applies animations from this table, not from inline strings, and a test reads `animations.md` and compares.

| Screen | Animations from `animations.md` |
|---|---|
| 1.1 | `spiral-open`, `card-deal`, `ring-turn`, `card-float` |
| 1.2 | `background-fade`, `ring-speed-up-intro`, `card-land`, `counter-turn`, `shape-pop-in` |
| 1.3 | `background-fade`, `ring-speed-up-transform`, `gather-into-deck`, `bloom-fan-out`, `bloom-turn`, `badge-spin-in`, `heart-beat`, `badge-glint`, `badge-sparkle`, `badge-turn` |
| Launch | `launch-grow`, `launch-burst` |

**Known gaps between the live code and `animations.md`.** These are what the per-screen tests will fail on first.

| Gap | Today | `animations.md` |
|---|---|---|
| Five named animations are not used | `background-fade`, `ring-speed-up-intro`, `ring-speed-up-transform`, `gather-into-deck` and `badge-sparkle` exist in `motion.css` but no code uses them. The ring's speed and angle are hand-coded (`RING_TIME`, `CARRY_DEG`, `RING_SPEED`). | They are listed for 1.2 and 1.3 |
| `card-deal` | 0.9s each, 0.02s apart | 1.25s each, about 0.03s apart |
| Badge entrance | `card-land` 0.7s after 0.9s | `badge-spin-in` 0.9s after 1.1s |
| `badge-glint` | 1.4s after 2s | 1.5s after 2.3s |
| Retired animations still in use | `check-card-leave`, `cards-part-left` and `cards-part-right` (old screen 03), `cards-join-left` and `cards-join-right` (old screen 04) | Not listed |

The ring's angle must carry from one screen to the next. The named animations may restart it. So the first build step is a short spike: apply `ring-speed-up-intro` and check it continues from the current angle. If it does not, keep the current angle-carrying code, apply the named animation for the speed change only, and tell the owner.

The five retired keyframes (`check-card-leave`, `cards-part-left`, `cards-part-right`, `cards-join-left`, `cards-join-right`) are removed from `design-reference/motion.css` as part of this work, once nothing uses them. The owner has agreed to this edit.

### Parts from the design system (dependency)

| Part | Used for | Design-system task |
|---|---|---|
| `MenuRow` with the default tone | The row over the picture, with the `--menu-button-tint` token | 3.4, 6.2 |
| Icon button | Back, and pause and play | 6.1 |
| Quiet pill | Skip | 6.1 |
| Primary button | The main button | 6.1 |

Until those tasks are done, the intro keeps its current classes (`.icon-button`, `.intro__skip`, `.button-primary`). The tasks note where to swap.

### Visual parity with the reference pages (Requirement 10)

The reference pages `design-reference/screens/1.1-…html` to `1.3-…html` are the source for the look. The build keeps the structure above (one mounted scene, the reducer, the motion and copy tables, the design-system parts) and replaces the drawing data and CSS.

**Gaps found on December 27, built app against reference:**

| Area | In the app now | Reference page |
|---|---|---|
| Picture background | `brand-violet`, then `sheen-pink`, `category-rides` and `category-going-out` layers that fade per screen (`.intro__bg--1` to `--4`) | `light-purple` on all three, with `streak` and the top gloss |
| Picture height | `picture-poster` (616px), centre point `.intro__origin` at 300px | `picture-xl` (560px), `radius-36` bottom corners, centre at 195, 272 |
| 1.1 ring | 20 cards from a formula, with white cards in the color list | 35 cards, each with its own position, angle, size, color, icon and float time |
| Icons | `CATEGORY_ICON_PATHS` has no `music`, `gift` or `star` | The page's icon sprite uses all three |
| 1.2 card | Large card in `category-shopping` | 176 by 236px blue card with the music icon, and a 76px lime check with a 6px white edge |
| 1.3 badge and bloom | Black badge. Eight bloom cards of mixed sizes, uneven angles, one white | White badge with a solid `ink` heart. Eight 78 by 120px cards, 45 degrees apart |
| Heading | Breaks onto more lines | `heading-1` with `text-wrap: balance`, in the page's text width |

**Data copied from the pages.** The ring cards (1.1), the blue card and check (1.2), and the bloom cards and badge (1.3) become typed tables in `src/screens/setup/introScene.data.ts`. Each entry is copied from the reference page's inline styles. Colors are written as tokens. The four raw colors become new system tokens in `design-reference/tokens.css`:

| Token | Value | Used for |
|---|---|---|
| `--card-blue` | `#62A8FF` | The blue music card on 1.1 to 1.3 |
| `--card-lavender` | `#B3A1FF` | The lavender gift card in the ring |
| `--card-green` | `#009419` | The green subscriptions card in the ring and bloom |
| `--badge-shade` | `#F4F0FF` | The lavender end of the white badge's gradient on 1.3 |

**Visual check.** `scripts/visual-check.mjs`, run by `npm run visual`, uses the installed Chrome through `puppeteer-core` at 390 by 844 with reduced motion forced on, so both sides show the finished picture. For each screen it:

1. Opens the reference page from `design-reference/screens/`, and waits for fonts to load.
2. Opens the built app on the dev server, starts from a clear record, and taps forward to the screen.
3. Compares the two screenshots with `pixelmatch` and `pngjs`, and writes `visual-results/<screen>-diff.png`.
4. Fails the screen when more than 2% of pixels differ, and prints each screen's percentage.

`visual-results/` is kept out of git. The check is not part of `npm test`, because it needs Chrome and the dev server. It is run at the checkpoint (Requirement 10.9). The owner chose this method and the 2% tolerance (open question 6 in the requirements).

### Start over (new function)

`clearIntroForStartOver(rec: SetupRecord): SetupRecord` returns the record with `introDone: false` and `motionPaused` unchanged. The Connect with Plaid spec calls it from its Start over flow, so the rule lives in one place (Requirement 8.6).

## Data Models

The setup record keeps its shape. The intro reads and writes only two fields:

| Field | Written by | Meaning |
|---|---|---|
| `introDone` | The `finish` effect | The person finished or skipped the intro |
| `motionPaused` | The pause toggle | The person paused the moving picture |

The current screen is not stored. A reload before finishing shows 1.1 (Requirement 8.5).

## Correctness Properties

*A property is a statement that should hold for every valid input. These properties test the pure reducer and the record logic. What the screens look like is covered by the example tests in the Testing Strategy.*

### Property 1: Navigation stays on the three screens, one step at a time

*For any* sequence of forward and back events with increasing timestamps, the screen is always one of 1.1, 1.2 or 1.3, each accepted move changes the screen by exactly one, Back on 1.1 changes nothing, and Back or forward from a screen moves it only to the neighbor on that side.

**Validates: Requirements 1.3, 5.2**

### Property 2: Finishing happens exactly once, and nothing after it counts

*For any* sequence of forward, back, skip and launch-end events, at most one `finish` effect is returned. After `finish`, every later forward, back, skip and launch-end event changes nothing. WHEN `reduced` is true, a forward from 1.3 finishes at once and the phase is never `launching`. WHEN `reduced` is false, a forward from 1.3 enters `launching`, and forward, back and skip during `launching` change nothing.

**Validates: Requirements 1.6, 2.2, 2.3, 6.3, 7.2, 7.3**

### Property 3: The pause choice depends only on how many times it was toggled

*For any* sequence of events that includes toggles, the final `paused` equals the starting value flipped once for each toggle. Forward, back, skip and launch events never change it, and forward, back and skip are accepted exactly as they would be with the pause off.

**Validates: Requirements 4.5, 4.6, 4.8**

### Property 4: Taps inside the lock window are ignored, and taps after it are accepted

*For any* accepted forward or back event at time `t`, any later forward or back event at a time before `t + STEP_LOCK_MS` changes nothing, and one at or after that time is treated as a new event.

**Validates: Requirements 7.4**

### Property 5: The intro writes only its two fields, and the start screen follows the record

*For any* setup record and any sequence of events, the record after the intro differs from the record before it only in `introDone` and `motionPaused`. `startScreen` returns `"1.1"` for any record whose `introDone` is false. `clearIntroForStartOver` returns `introDone` false and the same `motionPaused` as its input.

**Validates: Requirements 1.5, 8.4, 8.5, 8.6**

## Error Handling

- **Storage is unavailable.** The record lives in memory for the visit, as today. The intro behaves the same, and a reload shows 1.1.
- **`matchMedia` is missing.** `useReducedMotion` returns false, as today.
- **The reduced-motion setting changes while the intro is open.** The hook already follows changes. The scene switches to its finished picture and hides or shows the pause button without a reload (Requirement 6 and design-system 8.6).
- **The page is left during the launch** (the person closes the tab, or the component unmounts): the timer is cleared and nothing is saved or navigated afterward.
- **A very fast double tap** is absorbed by the lock (Requirement 7.4) and by the `finish`-once rule (Requirement 7.2).
- **A pause toggle after finishing** is still saved, because it is a setting and not navigation.

## Testing Strategy

Property tests use `fast-check`, which is installed, with vitest, at least 100 iterations each, and are tagged `Feature: welcome-and-introduction, Property N: <title>`. The reducer takes explicit timestamps, so no timers are needed in property tests.

| Requirement | Test | Kind |
|---|---|---|
| 1.3, 5.2 | Property 1 | Property |
| 1.6, 2.2, 2.3, 6.3, 7.2, 7.3 | Property 2 | Property |
| 4.5, 4.6, 4.8 | Property 3 | Property |
| 7.4 | Property 4 | Property |
| 1.5, 8.4, 8.5, 8.6 | Property 5 | Property |
| 1.1, 1.2, 1.4, 5.3 | Render each screen and compare words, buttons and Back labels with the copy table and the registry | Example |
| 2.1, 4.1, 4.2, 6.2 | Check Skip and the pause button exist, their labels and `aria-pressed`, and that the pause button is hidden under reduced motion | Example |
| 3.1, 5.1 | Walk the screens and check the ring element is the same node, and that Back shows the still class with no entrance classes | Example |
| 3.2, 3.3, 3.7, 9.2 | Check the picture height class, `aria-hidden`, heading below the picture, no step tag, and the DOM order | Example |
| 3.4, 3.8, 3.9 | One test per screen that reads `animations.md` and compares the animations the screen applies, with length, delay and curve | Example |
| 3.5 | Fake timers: after "Let’s go" the launching class shows, then screen 2.1 opens after `time-launch` | Example |
| 4.3, 4.4, 4.7 | Paused class applies to looping animations only, the live region text, and the stored record | Example |
| 6.1, 6.4 | Mock the media query, check the finished state, and flip it while mounted | Example |
| 7.1 | No control is disabled before the launch | Example |
| 8.1 to 8.3 | No input element, and no network call while the screens are shown | Example |
| 9.1, 9.3 | Design-system checks and, per screen, focus on the heading, keyboard use and spoken labels | Example |
| 10.2 to 10.7 | Render each screen and compare the drawing tables, sizes, colors as tokens, and the picture class with values read from the reference page | Example |
| 10.1, 10.8, 10.9 | `npm run visual`: screenshot each built screen and its reference page and compare pixels within the tolerance | Visual |

Not mechanically testable: Requirement 3.6, which the design-system motion test covers once the intro animations are in its input.

### Items for the owner to confirm

1. **Resolved: `STEP_LOCK_MS` is 400ms.** Confirmed by the owner. It is long enough to catch a double tap and short enough not to feel unresponsive.
2. **Resolved: ring spike fallback.** If the named animations cannot carry the ring's angle, the angle stays hand-carried and the named animation is used for the speed change only. The spike's result is reported to the owner.
3. **Resolved: retired keyframes.** They are removed from `motion.css` as part of the Welcome work (task 7), once nothing uses them.
4. **Resolved: hand-off id.** The intro keeps calling `navigate("05")`. The Onboarding spec's tasks rename `"05"` to `"2.1"` and update this one call. Each spec renames only its own screens.
