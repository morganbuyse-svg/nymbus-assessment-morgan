# Requirements Document

## Introduction

Welcome and introduction is the first part of the journey. Someone opens the app for the first time, and three short screens share the idea, show how it works, and explain what they will get from it. They need only taps, and they can skip at any time.

This spec covers screens 01, 02 and 04 in `design-reference/screens.md`. Screen 03 is retired, so the numbers skip it. The words, sizes and timing are in `screens.md`, and every animation with its length and curve is in `design-reference/animations.md`. The key requirements and edge cases come from `design-reference/requirements-and-edge-cases.md`.

It builds on the Foundations spec (`.kiro/specs/foundations/`). Which screen the app opens on, including a returning visitor, is Foundations Requirement 9. This spec states only its own entry and exit.

Entry: the app opens with no Setup_Record, or with the intro not finished.
Exit: Onboarding, screen 05, from "Let's go" or Skip.

Not in this spec: choosing spending types and values (Onboarding), the shared accessibility and layout rules (a design-system spec, still to be written), and any server behavior.

## Glossary

- **System**: The Worth It app, including its screens and the Server.
- **Intro_Screens**: Screens 01, 02 and 04, in that order.
- **Scene**: The one continuous picture behind the Intro_Screens. A ring of purchase cards that keeps turning across all three screens.
- **Setup_Record**: What the browser keeps about where a person is in the journey, as defined in the Foundations spec.
- **Motion_Paused**: The person's choice to pause the Scene. It is kept in the Setup_Record.
- **Reduced_Motion**: The person's operating system setting to reduce motion.
- **Finished_Picture**: A screen's picture in its final state, with no animation playing.

## Requirements

### Requirement 1: Show three short screens

**User Story:** As a new person, I want a short introduction, so that I understand the idea and the value without being slowed down.

#### Acceptance Criteria

1. THE System SHALL show the Intro_Screens in the order 01, 02, 04, with the words and buttons below, as given in `design-reference/screens.md`:

   | Screen | Heading | Button | Back |
   |---|---|---|---|
   | 01 Welcome | "There's so much in the world. What matters is what's worth it to you." | "Get started" shows 02 | None |
   | 02 Intro | "Sort last week's purchases by what was worth it to you." | "Show me how" shows 04 | Shows 01 |
   | 04 Transform | "Knowing what you value can change how you spend and live." | "Let's go" shows 05 | Shows 02 |

2. THE System SHALL need one tap on each Intro_Screen to go forward.
3. THE System SHALL NOT show a fourth Intro_Screen, and SHALL NOT show the retired screen 03.
4. WHEN the app opens with no Setup_Record, or with the intro not finished, THE System SHALL show screen 01.
5. WHEN a person taps "Let's go" on screen 04, THE System SHALL mark the intro finished in the Setup_Record and show screen 05.

*Carried from: getting-started R1.1 and R1.3, R2.1 to R2.4. Changed from four screens to three, with new words on 02 and 04 and a new final button.*

### Requirement 2: Let people skip

**User Story:** As someone who doesn't need the introduction, I want to skip it, so that I can start straight away.

#### Acceptance Criteria

1. THE System SHALL show a "Skip" button on every Intro_Screen.
2. WHEN a person taps "Skip" on any Intro_Screen, THE System SHALL mark the intro finished in the Setup_Record and show screen 05, the first Onboarding screen.
3. WHEN a person taps "Skip", THE System SHALL show screen 05 straight away, without replaying or finishing the animation.

*Carried from: getting-started R2.2.*

### Requirement 3: Keep one picture moving across the three screens

**User Story:** As a new person, I want the picture to feel like one scene, so that the three screens read as one story.

#### Acceptance Criteria

1. THE System SHALL show the Scene on every Intro_Screen as one continuous picture, with the ring of purchase cards starting each screen where the last one ended and never restarting.
2. THE System SHALL show the Scene in the `picture-xl` height, with `radius-36` bottom corners, and the menu row over the picture with translucent white buttons.
3. THE System SHALL place the tag, if any, and the heading below the picture.
4. WHEN screen 01 opens, THE System SHALL spiral the purchase cards out from the center once over `time-welcome`, then keep them turning.
5. WHEN screen 02 opens, THE System SHALL keep the Scene's colors, speed the ring up a little and fade it behind a single large blue card that lands in the middle, then turns slowly the other way, with a check popping onto its corner.
6. WHEN screen 04 opens, THE System SHALL fade out the blue card, gather the ring's cards into a white badge with a solid `ink` heart, fan eight cards out behind it at equal angles, and run a light once around the badge.
7. WHEN a person taps "Let's go", THE System SHALL wind the badge back, grow it until it fills the screen in white over `time-launch`, and open screen 05 from the center in a circle.
8. THE System SHALL animate only transform and opacity, except for the one `clip-path` circle that opens screen 05.
9. THE System SHALL hide the Scene's drawings from screen readers.

*Carried from: getting-started R2.8; `design-reference/animations.md` and the motion rules in `.kiro/steering/design-system.md`. The exact curves and lengths are in `animations.md`.*

### Requirement 4: Let people pause the motion

**User Story:** As someone who finds motion distracting, I want to pause it, so that I can read in peace.

#### Acceptance Criteria

1. THE System SHALL show a pause and play button on every Intro_Screen, at least 44px by 44px, beside Skip, with a spoken label that says what it will do.
2. WHEN a person pauses the Scene, THE System SHALL stop the motion on that screen and set Motion_Paused in the Setup_Record.
3. WHILE Motion_Paused is set, THE System SHALL show every other Intro_Screen paused too, until the person plays it again.
4. WHEN a person plays the Scene again, THE System SHALL clear Motion_Paused and carry on from where the Scene stopped.
5. THE System SHALL keep Motion_Paused in the browser only.

*Carried from: getting-started R2.6 and R2.7. The reason for the button is the rule that motion running for more than 5 seconds needs a pause control, in `.kiro/steering/design-system.md`.*

### Requirement 5: Go back without a replay

**User Story:** As a person who went back to re-read a screen, I want to see it finished, so that I don't wait for the animation again.

#### Acceptance Criteria

1. WHEN a person activates Back on screen 02 or 04, THE System SHALL show the previous Intro_Screen with its Finished_Picture and no replay.
2. THE System SHALL NOT show a Back button on screen 01.

*Carried from: getting-started R2.5.*

### Requirement 6: Respect reduced motion

**User Story:** As someone who has turned motion off, I want a still screen with nothing lost, so that the introduction works for me.

#### Acceptance Criteria

1. WHERE Reduced_Motion is on, THE System SHALL show each Intro_Screen's Finished_Picture straight away, with nothing turning.
2. WHERE Reduced_Motion is on, THE System SHALL hide the pause and play button.
3. WHERE Reduced_Motion is on, WHEN a person taps "Let's go" or "Skip", THE System SHALL show screen 05 straight away, without the circle opening.
4. WHERE Reduced_Motion is on, THE System SHALL still show every heading, button and Skip.

*Carried from: getting-started R2.9 and R2.10.*

### Requirement 7: Ask for nothing

**User Story:** As a new person, I want to look around without handing anything over, so that I feel safe.

#### Acceptance Criteria

1. THE System SHALL need no typing on any Intro_Screen, and SHALL show no text field.
2. THE System SHALL NOT ask for or store personal details on any Intro_Screen.
3. THE System SHALL NOT call Plaid, and SHALL NOT request purchases, while an Intro_Screen is shown.
4. WHEN a person activates a control on an Intro_Screen, THE System SHALL store only the intro-finished flag and Motion_Paused.

*Carried from: getting-started R2.11. Criteria 2 to 4 are new wording of the same idea, to make it testable.*

### Requirement 8: Work with keyboard and screen reader

**User Story:** As someone who uses a keyboard or a screen reader, I want the introduction to work for me, so that I can start the app too.

#### Acceptance Criteria

1. WHEN an Intro_Screen opens, THE System SHALL move keyboard focus to its heading, and SHALL keep the order of menu row, heading, then button.
2. THE System SHALL allow every action on the Intro_Screens, including Back, Skip, pause and play, and the main button, with the keyboard alone.
3. THE System SHALL give every button a spoken label and a size of at least 44px.
4. THE System SHALL show a 3px `ink` focus ring, 3px outside each control.
5. THE System SHALL NOT use red.

*Carried from: getting-started R18. The shared rules for every screen are expected to move to a design-system spec. These criteria stay here until that spec exists.*

## Open questions

1. **Shared accessibility and layout rules.** Requirement 8 repeats rules that apply to every screen. If a design-system spec is written, this moves there. Confirm.
2. **Where the words live.** The headings and buttons are written into Requirement 1 in full. If `screens.md` changes, both must change. I'd keep them in the spec so the test can check them.
3. **Dead code.** `Screen03.tsx` and the old four-screen words in `IntroScene.tsx` are removed during build. That is a task, not a requirement.
