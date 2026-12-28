# Requirements Document

## Introduction

Welcome and introduction is the first part of the journey. Someone opens the app for the first time, and three short screens share the idea, show how it works, and explain what they will get from it. They need only taps, and they can skip at any time.

This spec covers screens 1.1, 1.2 and 1.3 in `design-reference/screens.md`. The old screen 03 is retired and has no number in the new scheme. Screen numbers follow the journey scheme at the top of `design-reference/screens.md`, for example 1.1 for the old 01. The words, sizes and timing are in `screens.md`, and every animation with its length and curve is in `design-reference/animations.md`. The key requirements and edge cases come from `design-reference/requirements-and-edge-cases.md`.

It builds on the Foundations spec (`.kiro/specs/foundations/`). Which screen the app opens on, including a returning visitor, is Foundations Requirement 9. This spec states only its own entry and exit.

Entry: the app opens with no Setup_Record, or with the intro not finished.
Exit: Onboarding, screen 2.1, from "Let’s go" or Skip.

Not in this spec: choosing spending types and values (Onboarding), the shared accessibility and layout rules (a design-system spec, still to be written), any spoken position indicator such as "Screen 1 of 3" (deferred to the design-system spec), and any server behavior.

## Glossary

- **System**: The Worth It app, including its screens and the Server.
- **Intro_Screens**: Screens 1.1, 1.2 and 1.3, in that order.
- **Scene**: The one continuous picture behind the Intro_Screens. A ring of purchase cards that keeps turning across all three screens.
- **Setup_Record**: What the browser keeps about where a person is in the journey, as defined in the Foundations spec.
- **Motion_Paused**: The person's choice to pause the Scene. It is kept in the Setup_Record.
- **Looping_Motion**: The animations that repeat without end: `ring-turn`, `counter-turn`, `card-float`, `bloom-turn`, `badge-turn` and `badge-glint`, as listed in `design-reference/animations.md`.
- **Entrance_Motion**: The animations that play once when a screen opens, such as `spiral-open`, `card-deal`, `card-land`, `shape-pop-in`, `gather-into-deck`, `bloom-fan-out`, `badge-spin-in` and `heart-beat`.
- **Launch**: The animation that plays when a person taps "Let’s go": the badge winds back, grows to fill the screen in white over `time-launch`, and screen 2.1 opens from the center in a circle.
- **Reduced_Motion**: The person's operating system setting to reduce motion.
- **Finished_Picture**: A screen's picture in its final state, with no animation playing.

## Requirements

### Requirement 1: Show three short screens

**User Story:** As a new person, I want a short introduction, so that I understand the idea and the value without being slowed down.

#### Acceptance Criteria

1. THE System SHALL show the Intro_Screens in the order 1.1, 1.2, 1.3, with the words and buttons below, as given in `design-reference/screens.md`:

   | Screen | Heading | Button | Back |
   |---|---|---|---|
   | 1.1 Welcome: Opening screen | "There’s so much in the world. What matters is what’s worth it to you." | "Get started" shows 1.2 | None |
   | 1.2 Welcome: How it works | "Sort last week’s purchases by what was worth it to you." | "Show me how" shows 1.3 | Shows 1.1 |
   | 1.3 Welcome: Why it helps | "Knowing what you value can change how you spend and live." | "Let’s go" shows 2.1 | Shows 1.2 |

2. THE System SHALL write the apostrophes in these words as the typographic apostrophe (’), exactly as the screens draw them.
3. THE System SHALL need one tap on each Intro_Screen to go forward.
4. THE System SHALL NOT show a fourth Intro_Screen, and SHALL NOT show the retired old screen 03.
5. WHEN the app opens with no Setup_Record, or with the intro not finished, THE System SHALL show screen 1.1.
6. WHEN a person taps "Let’s go" on screen 1.3, THE System SHALL mark the intro finished in the Setup_Record and show screen 2.1 after the Launch.

*Carried from: getting-started R1.1 and R1.3, R2.1 to R2.4. Changed from four screens to three, with new words on 1.2 and 1.3 and a new final button.*

### Requirement 2: Let people skip

**User Story:** As someone who doesn't need the introduction, I want to skip it, so that I can start straight away.

#### Acceptance Criteria

1. THE System SHALL show a "Skip" button on every Intro_Screen.
2. WHEN a person taps "Skip" on any Intro_Screen, THE System SHALL mark the intro finished in the Setup_Record and show screen 2.1, the first Onboarding screen.
3. WHEN a person taps "Skip", THE System SHALL show screen 2.1 straight away, without the Launch and without finishing the animation that is playing.

*Carried from: getting-started R2.2.*

### Requirement 3: Keep one picture moving across the three screens

**User Story:** As a new person, I want the picture to feel like one scene, so that the three screens read as one story.

#### Acceptance Criteria

1. THE System SHALL show the Scene on every Intro_Screen as one continuous picture, with the ring of purchase cards starting each screen where the last one ended and never restarting.
2. THE System SHALL show the Scene in the `picture-xl` height, with `radius-36` bottom corners, and the menu row over the picture with round translucent buttons tinted with `ink`, as drawn on screens 1.1, 1.2 and 1.3.
3. THE System SHALL place the heading below the picture, and SHALL show no tag and no progress bar on the Intro_Screens.
4. THE System SHALL play on each Intro_Screen the animations that `design-reference/animations.md` lists for it, with the name, length, delay and curve given there. In short:
   1. Screen 1.1: the cards spiral out from the center once over `time-welcome` (`spiral-open`, `card-deal`), then keep turning.
   2. Screen 1.2: the ring speeds up and fades behind one large blue card that lands in the middle (`ring-speed-up-intro`, `card-land`), then turns slowly the other way (`counter-turn`), and a check pops onto its corner (`shape-pop-in`).
   3. Screen 1.3: the blue card fades out, the ring’s cards gather into a white badge with a solid `ink` heart (`gather-into-deck`, `badge-spin-in`, `heart-beat`), eight cards fan out behind it at equal angles (`bloom-fan-out`), and a light runs once around the badge (`badge-glint`).
5. WHEN a person taps "Let’s go", THE System SHALL run the Launch, and SHALL then open screen 2.1 from the center in a circle.
6. THE System SHALL animate only transform and opacity, except for the one `clip-path` circle that opens screen 2.1.
7. THE System SHALL hide the Scene's drawings from screen readers.
8. THE System SHALL include a test that reads `design-reference/motion.css` and fails if any animation used by the Intro_Screens changes a property other than transform, opacity or the one `clip-path` circle.
9. THE System SHALL include a test for each Intro_Screen that checks the animations listed for it in `animations.md` are applied, with the stated length, delay and curve.

*Carried from: getting-started R2.8; `design-reference/animations.md` and the motion rules in `.kiro/steering/design-system.md`. The exact curves and lengths are in `animations.md`.*

### Requirement 4: Let people pause the motion

**User Story:** As someone who finds motion distracting, I want to pause it, so that I can read in peace.

#### Acceptance Criteria

1. THE System SHALL show a pause and play button on every Intro_Screen, at least 44px by 44px, beside Skip, because motion that runs for more than 5 seconds needs a pause control.
2. THE System SHALL give the button the spoken label "Pause background motion" while the Scene is playing and "Play background motion" while it is paused.
3. WHEN a person pauses the Scene, THE System SHALL stop every Looping_Motion on that screen, SHALL let any Entrance_Motion that is playing finish, and SHALL set Motion_Paused in the Setup_Record.
4. WHEN a person pauses or plays the Scene, THE System SHALL announce "Background motion paused" or "Background motion playing" in the screen's polite live region.
5. WHILE Motion_Paused is set, THE System SHALL show every other Intro_Screen with its Looping_Motion stopped too, until the person plays it again.
6. WHEN a person plays the Scene again, THE System SHALL clear Motion_Paused and carry on from where the Looping_Motion stopped.
7. THE System SHALL keep Motion_Paused in the browser only.
8. THE System SHALL NOT let pausing block or delay "Get started", "Show me how", "Let’s go", Back or Skip.

*Carried from: getting-started R2.6 and R2.7. The reason for the button is the 5-second rule in `.kiro/steering/design-system.md`. Criteria 2 to 4 and 8 are new. The labels come from the HTML for screens 1.1, 1.2 and 1.3.*

### Requirement 5: Go back without a replay

**User Story:** As a person who went back to re-read a screen, I want to see it finished, so that I don't wait for the animation again.

#### Acceptance Criteria

1. WHEN a person activates Back on screen 1.2 or 1.3, THE System SHALL show the previous Intro_Screen with its Finished_Picture and no replay.
2. THE System SHALL NOT show a Back button on screen 1.1.
3. THE System SHALL give each Back button a spoken label that names where it goes: "Back to welcome" on screen 1.2, and "Back to intro" on screen 1.3.

*Carried from: getting-started R2.5. Criterion 3 is new. Screen 1.3 is drawn with the label "Back", so this is a small change to the design.*

### Requirement 6: Respect reduced motion

**User Story:** As someone who has turned motion off, I want a still screen with nothing lost, so that the introduction works for me.

#### Acceptance Criteria

1. WHERE Reduced_Motion is on, THE System SHALL show each Intro_Screen's Finished_Picture straight away, with nothing turning.
2. WHERE Reduced_Motion is on, THE System SHALL hide the pause and play button.
3. WHERE Reduced_Motion is on, WHEN a person taps "Let’s go" or "Skip", THE System SHALL show screen 2.1 straight away, without the Launch or the circle.
4. WHERE Reduced_Motion is on, THE System SHALL still show every heading, button and Skip.
5. WHEN Reduced_Motion is turned on or off while an Intro_Screen is shown, THE System SHALL switch to the matching state without a reload, showing the Finished_Picture and hiding the pause button, or showing the pause button again.

*Carried from: getting-started R2.9 and R2.10. Criterion 5 is new.*

### Requirement 7: Never make people wait, and handle quick taps

**User Story:** As someone in a hurry, I want every button to work as soon as I see it, so that I'm never stuck watching an animation.

#### Acceptance Criteria

1. THE System SHALL make Back, Skip, the pause and play button, and the main button usable from the first frame of every Intro_Screen, whatever animation is still playing.
2. WHEN a person activates "Let’s go" more than once, or activates "Let’s go" and then Skip, during the Launch, THE System SHALL act on the first activation only and show screen 2.1 once.
3. WHEN a person activates Back during the Launch, THE System SHALL ignore it.
4. WHEN a person activates a forward button, Back or Skip twice in quick succession on screens 1.1 and 1.2, THE System SHALL move only once.

*New. The Launch lasts about a second (`time-launch`), long enough for a second tap.*

### Requirement 8: Remember only the finish and the pause choice

**User Story:** As a new person, I want to look around without handing anything over, so that I feel safe.

#### Acceptance Criteria

1. THE System SHALL need no typing on any Intro_Screen, and SHALL show no text field.
2. THE System SHALL NOT ask for or store personal details on any Intro_Screen.
3. THE System SHALL NOT call Plaid, and SHALL NOT request purchases, while an Intro_Screen is shown.
4. WHEN a person uses an Intro_Screen, THE System SHALL store only the intro-finished flag and Motion_Paused.
5. THE System SHALL NOT remember which Intro_Screen a person was on, so WHEN the page is reloaded before the intro is finished, THE System SHALL show screen 1.1, as Foundations Requirement 9 says.
6. WHEN a person starts over from the Settings sheet, THE System SHALL clear the intro-finished flag, so the next open shows screen 1.1, and SHALL keep Motion_Paused, so a person who paused the motion is not shown moving pictures again.

*Carried from: getting-started R2.11. Criteria 2 to 6 are new wording of the same idea, to make it testable. Start over itself is specified in Connect with Plaid.*

### Requirement 9: Work with keyboard and screen reader

**User Story:** As someone who uses a keyboard or a screen reader, I want the introduction to work for me, so that I can start the app too.

#### Acceptance Criteria

1. WHEN an Intro_Screen opens, THE System SHALL move keyboard focus to its heading, and SHALL keep the order of menu row, heading, then button.
2. THE System SHALL allow every action on the Intro_Screens, including Back, Skip, pause and play, and the main button, with the keyboard alone.
3. THE System SHALL give every button a spoken label and a size of at least 44px.
4. THE System SHALL show a 3px `ink` focus ring, 3px outside each control.
5. THE System SHALL NOT use red.

*Carried from: getting-started R18. The shared rules for every screen are expected to move to a design-system spec. These criteria stay here until that spec exists.*

## Open questions

1. **Resolved: menu-button tint.** `.kiro/steering/design-system.md` now says picture screens use round buttons tinted with `ink` at 8%, matching screens 1.1, 1.2, 1.3, 4.1 and 4.2. The tint is still a raw value (`rgb(18 20 19 / 8%)`) in the HTML. It needs a token in `tokens.css`, which the design-system spec will add.
2. **Resolved: Back labels.** Both Back buttons are the same left-pointing chevron icon button, so their spoken labels follow one pattern. Screen 1.2 is "Back to welcome" and screen 1.3 is "Back to intro" (Requirement 5.3). The HTML for 1.3 says "Back" and should be updated to match.
3. **Resolved: pause choice after Start over.** The pause choice is kept (Requirement 8.6), to follow accessibility guidelines. It is a comfort setting, not personal data.
4. **Resolved: spoken position ("Screen 1 of 3").** No potential-scope log. It goes to the design-system spec as an open question, where it will be decided for every screen with steps.
5. **Resolved: dead code.** `Screen03.tsx` and the old four-screen words in `IntroScene.tsx` are removed during build. That is a build task, not a requirement. The tasks will include a check that nothing still imports the old screen 03.
