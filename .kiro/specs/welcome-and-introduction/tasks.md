# Implementation Plan: Welcome and Introduction

## Overview

The plan starts with the pure logic (the reducer and the record helpers), renames the screen ids, adds the copy and motion tables, rebuilds `IntroScene` as three screens on the reducer, and then adds a test for each requirement. The language is TypeScript, tested with vitest, fast-check and Testing Library, which the repo already uses. Tasks 4.8 and 5.8 depend on the design-system tasks 3.4, 6.1 and 6.2. If those are not done yet, keep the current classes (`.icon-button`, `.intro__skip`, `.button-primary`) and swap them when the design-system parts land.

## Tasks

- [ ] 1. Write the pure logic
  - [ ] 1.1 Write `introReducer` in `src/setup/introReducer.ts`
    - Types `IntroScreenId`, `IntroState`, `IntroEvent`, `IntroEffect`, the constant `STEP_LOCK_MS = 400`, and the rules in the design: one step at a time, the lock, first tap wins in `launching`, `skip` finishes from `idle`, `finish` at most once, and `toggle-pause` in every phase
    - _Requirements: 1.3, 1.6, 2.2, 2.3, 4.5, 4.8, 5.2, 6.3, 7.2, 7.3, 7.4_
  - [ ]* 1.2 Write property test for navigation
    - **Property 1: Navigation stays on the three screens, one step at a time**
    - **Validates: Requirements 1.3, 5.2**
  - [ ]* 1.3 Write property test for finishing
    - **Property 2: Finishing happens exactly once, and nothing after it counts**
    - **Validates: Requirements 1.6, 2.2, 2.3, 6.3, 7.2, 7.3**
  - [ ]* 1.4 Write property test for the pause choice
    - **Property 3: The pause choice depends only on how many times it was toggled**
    - **Validates: Requirements 4.5, 4.6, 4.8**
  - [ ]* 1.5 Write property test for the lock window
    - **Property 4: Taps inside the lock window are ignored, and taps after it are accepted**
    - **Validates: Requirements 7.4**
  - [ ] 1.6 Write `clearIntroForStartOver` in `src/setup/record.ts`
    - Return the record with `introDone` false and `motionPaused` unchanged
    - _Requirements: 8.6_
  - [ ]* 1.7 Write property test for the record and the start screen
    - **Property 5: The intro writes only its two fields, and the start screen follows the record**
    - **Validates: Requirements 1.5, 8.4, 8.5, 8.6**

- [ ] 2. Rename the screen ids
  - [ ] 2.1 Change `"01"`, `"02"`, `"03"` and `"04"` to `"1.1"`, `"1.2"` and `"1.3"`
    - Update `src/screens/setup/types.ts`, `registry.ts` and `src/setup/route.ts` (`startScreen` returns `"1.1"` when `introDone` is false)
    - Delete `Screen01.tsx` to `Screen04.tsx`, and update every import and test that named the old ids
    - Check that nothing still imports the old screen 03
    - _Requirements: 1.4, 1.5_

- [ ] 3. Add the copy and motion tables
  - [ ] 3.1 Write `INTRO_COPY` for the three screens
    - Headings and buttons from the design, with the typographic apostrophe (’), and the Back labels "Back to welcome" and "Back to intro"
    - _Requirements: 1.1, 1.2, 5.3_
  - [ ] 3.2 Write `INTRO_MOTION`
    - For each screen and the Launch, the animation names, lengths, delays and curves from `design-reference/animations.md`
    - _Requirements: 3.4_

- [ ] 4. Rebuild the scene
  - [ ] 4.1 Run the ring spike
    - Apply `ring-speed-up-intro` in a scratch change and check the ring continues from its current angle. If it does not, keep the current angle-carrying code and apply the named animation for speed only. Tell the owner which way it went
    - _Requirements: 3.1, 3.4_
  - [ ] 4.2 Rebuild `IntroScene` on `introReducer` with three screens
    - Remove the old step 3 markup and animations, and the old step 4 pair join
    - Send the `finish` effect to the record (`introDone: true`) and `navigate`, and clear timers on unmount
    - _Requirements: 1.1, 1.3, 1.4, 1.6, 2.1, 2.2, 2.3, 5.1, 5.2, 8.1, 8.2, 8.4_
  - [ ] 4.3 Wire the animations for 1.1 and 1.2 from `INTRO_MOTION`
    - 1.1: `spiral-open`, `card-deal` at the listed length and delay, `ring-turn`, `card-float`
    - 1.2: `background-fade`, `ring-speed-up-intro`, `card-land`, `counter-turn`, `shape-pop-in`
    - _Requirements: 3.1, 3.4, 3.6_
  - [ ] 4.4 Wire the animations for 1.3 from `INTRO_MOTION`
    - `background-fade`, `ring-speed-up-transform`, `gather-into-deck`, `bloom-fan-out`, `bloom-turn`, `badge-spin-in`, `heart-beat`, `badge-glint`, `badge-sparkle` and `badge-turn`
    - _Requirements: 3.1, 3.4, 3.6_
  - [ ] 4.5 Make the Launch and quick taps safe
    - Run `launch-grow` and `launch-burst` for `time-launch`, then open the next screen from the circle
    - Buttons are never disabled before the Launch. During the Launch, Back and Skip are ignored and the main button shows `aria-busy`
    - _Requirements: 3.5, 7.1, 7.2, 7.3, 7.4_
  - [ ] 4.6 Use one pause part and add the live region
    - Replace the inline pause button with the shared pause and play icon button (moved from `PauseButton` in `registry.ts`), keep the labels "Pause background motion" and "Play background motion", and announce "Background motion paused" or "Background motion playing" in a polite live region
    - Pausing stops looping motion and lets entrance motion finish
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_
  - [ ] 4.7 Handle reduced motion
    - Show the finished picture, hide the pause button, skip the Launch, and follow the setting while the screen is open
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  - [ ] 4.8 Swap in the design-system parts
    - Use `MenuRow` with the default tone, the shared icon button for Back and pause, the quiet pill for Skip and the primary button. Remove `.intro__skip` and the raw `rgb(255 255 255 / 55%)` background
    - _Requirements: 3.2, 3.3, 9.1, 9.2_

- [ ] 5. Add a test for each requirement
  - [ ] 5.1 Words, buttons and registry
    - Render each screen and compare words, buttons and Back labels with `INTRO_COPY`, check the apostrophes, check exactly three intro ids, and check no screen 03
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 5.3_
  - [ ] 5.2 Animations for each screen
    - One test per screen that reads `design-reference/animations.md` and compares the animations the screen applies, with length, delay and curve, and check the intro animations are in the design-system motion test input
    - _Requirements: 3.4, 3.8, 3.9_
  - [ ] 5.3 Pause and Skip
    - Check Skip and the pause button on every screen, labels and `aria-pressed`, the live region text, the paused class on looping motion only, the stored record, and that nothing is stored but the two fields
    - _Requirements: 2.1, 4.1, 4.2, 4.3, 4.4, 4.7, 8.4_
  - [ ] 5.4 Continuity and Back
    - Check the ring node is the same across screens, Back shows the finished picture with no entrance classes, and 1.1 has no Back
    - _Requirements: 3.1, 5.1, 5.2_
  - [ ] 5.5 Reduced motion
    - Mock the media query, check the finished state, hidden pause button, direct hand-off to 2.1, headings and buttons, and flip the setting while mounted
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  - [ ] 5.6 The Launch and quick taps
    - With fake timers, check the Launch runs for `time-launch` and then opens 2.1, that no control is disabled before it, and that a double tap and a tap during the Launch act once
    - _Requirements: 3.5, 7.1, 7.2, 7.3, 7.4_
  - [ ] 5.7 Privacy and reload
    - Check there is no input, no network call and no Plaid load while the screens are shown, and that a reload before finishing shows 1.1
    - _Requirements: 8.1, 8.2, 8.3, 8.5_
  - [ ] 5.8 Layout, focus, keyboard and spoken labels
    - Check the picture height class, `aria-hidden` on the scene, heading below the picture with no step tag, DOM order of menu row, heading and button, focus on the heading, every action by keyboard, and spoken labels
    - _Requirements: 3.2, 3.3, 3.7, 9.1, 9.2, 9.3_

- [ ] 6. Checkpoint
  - Run `npm test` and `npm run build`. Confirm the intro tests pass, nothing imports a deleted file, and the per-screen animation tests match `animations.md`. Ask the user if questions arise.

- [ ] 7. Remove the retired keyframes from `design-reference/motion.css`
  - Delete `check-card-leave`, `cards-part-left`, `cards-part-right`, `cards-join-left` and `cards-join-right` once nothing uses them. The owner has agreed to this edit to their file
  - Search `src/` first and confirm there are no remaining uses
  - _Requirements: 1.4_

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster first pass. The property tests are the only required tests for the reducer rules, so skip them only for a quick first pass.
- Requirement 3.6 is covered by the design-system motion test once the intro animations are in its input (task 5.2).
- Requirement 8.6 is delivered as `clearIntroForStartOver` (task 1.6). The Connect with Plaid spec calls it.
- Until Onboarding renames its ids, the intro navigates to `"05"` when it finishes.
- `STEP_LOCK_MS` is 400ms, confirmed by the owner.
- Tasks 4.2 to 4.8 all edit `IntroScene.tsx`, so they run one after another.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.6", "2.1"] },
    { "id": 1, "tasks": ["1.2", "1.3", "1.4", "1.5", "1.7", "3.1", "3.2"] },
    { "id": 2, "tasks": ["4.1"] },
    { "id": 3, "tasks": ["4.2"] },
    { "id": 4, "tasks": ["4.3"] },
    { "id": 5, "tasks": ["4.4"] },
    { "id": 6, "tasks": ["4.5"] },
    { "id": 7, "tasks": ["4.6"] },
    { "id": 8, "tasks": ["4.7"] },
    { "id": 9, "tasks": ["4.8"] },
    { "id": 10, "tasks": ["5.1", "5.2", "5.3", "5.4", "5.5", "5.6", "5.7", "5.8"] },
    { "id": 11, "tasks": ["6"] },
    { "id": 12, "tasks": ["7"] }
  ]
}
```
