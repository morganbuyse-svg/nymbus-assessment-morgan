# Animations

Every animation in the app, screen by screen. The keyframes are in `motion.css`, under the same names, and the shared lengths and curves are in `tokens.css`. `screens.md` says when each one plays and why. Pictures of the hardest ones, frame by frame, are in `motion/`.

## Rules

- Animate only transform and opacity. The circles that open and close a screen use `clip-path`, once each.
- The default curve is `ease-settle`, `cubic-bezier(0.3, 0.8, 0.3, 1)`. "Settle" in the tables means this one.
- Entrances play once. Add `.motion-once` to them, so the reduced motion rule switches them off.
- `.is-paused` pauses everything that loops. `.is-still` shows the finished picture, and is used when people go back.
- **Reduced motion:** every animation here is off, and the finished picture shows straight away. The last column only lists what else changes.

## Everywhere

| What moves | Name | Length and curve | Reduced motion |
|---|---|---|---|
| A button is pressed: it shrinks to 97% | Transition on `.button` | `time-press` | Only the color changes |
| A progress bar grows | Transition on width | 0.35s, `cubic-bezier(0.2, 0.8, 0.2, 1)` | Jumps to its new width |

## Introduction: 01, 02 and 04

| Screen | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 01 | The spiral opens and turns | `spiral-open` | `time-welcome`, `cubic-bezier(0.2, 0.7, 0.2, 1)` |
| 01 | 35 cards fly out from the middle | `card-deal` | 1.25s each, about 0.03s apart, Settle |
| 01, 02, 04 | The ring keeps turning | `ring-turn` | 90s a turn, linear, loops |
| 01, 02, 04 | Each card drifts a little | `card-float` | 3.3 to 5.8s, ease-in-out, back and forth, loops |
| 02, 04 | The background fades to the new one | `background-fade` | 0.7s, ease-out |
| 02 | The ring speeds up, then settles | `ring-speed-up-intro` | `time-carry`, `ease-carry` |
| 02 | One large card lands | `card-land` | 0.8s, after 0.35s, Settle |
| 02 | The large card turns slowly the other way | `counter-turn` | 45s a turn, linear, loops |
| 02 | The lime check pops onto its corner | `shape-pop-in` | `time-enter`, after 1s, Settle |
| 04 | The ring speeds up again | `ring-speed-up-transform` | `time-carry`, `ease-carry` |
| 04 | The ring's cards fly into the middle | `gather-into-deck` | `time-gather` each, 0.022s apart, from 0.15s, `ease-gather` |
| 04 | Eight cards fan out | `bloom-fan-out` | 0.75s each, 0.04s apart, from 1s, `cubic-bezier(0.3, 1.25, 0.5, 1)` |
| 04 | The eight cards turn as one | `bloom-turn` | 48s a turn, linear, loops |
| 04 | The white badge spins in | `badge-spin-in` | 0.9s, after 1.1s, Settle |
| 04 | The heart beats once | `heart-beat` | 1s, after 1.55s, Settle |
| 04 | A light runs around the badge | `badge-glint` | 1.5s, after 2.3s, `cubic-bezier(0.45, 0.05, 0.4, 1)` |
| 04 | Three small sparkles | `badge-sparkle` | 0.75s, after 3.65s, 3.75s and 3.82s, ease-out |
| 04 | The badge turns slowly | `badge-turn` | 60s a turn, linear, loops |

**Leaving 04 for 05:** the badge winds back, then grows to fill the screen (`launch-grow`, `time-launch`, `cubic-bezier(0.6, -0.3, 0.75, 0.6)`). The cards burst outward with it (`launch-burst`, `time-launch`, `ease-launch`).

**Reduced motion:** the pause button is hidden, and "Let's go" opens 05 straight away.

## Setup: 05, 06 and 07

| Screen | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 05 | The screen opens from the middle in a circle, only when coming from 04 | `circle-reveal` | 0.75s, `cubic-bezier(0.4, 0.2, 0.2, 1)` |
| 05 | The tiles rise in turn, only when coming from 04 | `tile-rise` | 0.45s each, 0.035s apart, from 0.18s, `cubic-bezier(0.3, 1.5, 0.5, 1)` |
| 05, 06 | A picked tile grows 3% | Transition on transform | 0.35s, `cubic-bezier(0.3, 1.6, 0.5, 1)` |
| 07 | Four cards stream out of the bank | `card-from-bank` | 0.9s each, after 0.15s, 0.35s, 0.55s and 0.75s, Settle |
| 07 | The three points pop in | `shape-pop-in` | `time-enter`, after 0.95s, 1.1s and 1.25s, Settle |

## Importing: 08 and 09

Frames: `motion/08-to-09-lock.png`

| Screen | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 08 | The badge spins in | `badge-spin-in` | 0.8s, Settle |
| 08 | The badge turns slowly | `badge-turn` | 60s a turn, linear, loops |
| 08 | White cards drop into the lock | `sort-card-in` | 2.7s each, one every 0.9s, linear, loops |
| 08 | The lock swells as each card lands | `sort-lock-swell` | 0.9s, after 0.1s, ease-in-out, loops |
| 08 | The shackle bobs | `sort-shackle-bob` | 1.8s, ease-in-out, loops |
| 08 | Category shapes pop out from behind the badge | `sort-shape-out` | 0.75s each, 0.4s apart, from 0.7s, `cubic-bezier(0.3, 1.45, 0.5, 1)` |
| 08, 09 | The shapes circle the badge, upright | `sort-orbit` | 44s a turn, linear, loops |
| 09 | The lock clicks shut | `sort-shackle-shut` | 0.28s, `cubic-bezier(0.5, 0, 0.3, 1)` |
| 09 | The lock shrinks away | `sort-lock-done` | 0.9s, `cubic-bezier(0.4, 0, 0.4, 1)` |
| 09 | The number lands | `count-land` | 0.55s, after 0.85s, `cubic-bezier(0.3, 1.5, 0.5, 1)` |
| 09 | Three small sparkles | `badge-sparkle` | 0.8s, after 1.25s, 1.4s and 1.5s, ease-out |
| 09 | The heading, text and button rise | `rise-in` | 0.4s, after 0.95s, 1s and 1.05s, ease-out |

**Reduced motion:** the badge, the open lock and all six shapes are still, and there are no cards.

## Reviews: 10, 24, 35, 36, 37 and 39

Frames: `motion/24-leave-out.png`

| What moves | Name | Length, delay and curve | Reduced motion |
|---|---|---|---|
| A new card's shape pops in | `shape-pop-in` | `time-enter`, Settle | Still |
| Then it swells to 1.05 and back | `shape-breathe` | 2s, after 0.6s, ease-in-out, plays twice | Still |
| The card follows the finger | `shapeTransform` in `helpers.js` | No delay. It tilts 1 degree for every 18px | Same. It follows the finger |
| The label shows while dragging | Transition on opacity | 0.15s | No fade |
| The matching button grows up to 6%, and its shape turns up to 24 degrees | Transition on transform | 0.3s, `cubic-bezier(0.3, 1.4, 0.5, 1)` | Only the color changes |
| A rated card leaves toward its choice | Transition on transform | `time-exit`, `ease-exit` | The next card replaces it |
| A short drag springs back | Transition on transform | `time-exit`, `ease-exit` | Jumps back |
| Left out: the card feeds through the shredder | `shred-feed` | `time-shred`, `ease-shred` | The next card replaces it |
| Left out: 14 clippings pop up and fall | `paper-clipping` | `time-clippings`, up to 0.15s apart | None |

**The swipe hint,** on the first card of the first review only. All five play together, once, for 4.2s after 0.5s, with `cubic-bezier(0.45, 0, 0.25, 1)`: `practice-card-sway`, `practice-label-right`, `practice-label-left`, `practice-button-right` and `practice-button-left`. The first touch or key stops them.

## The first review's ending: 11

Frames: `motion/11-to-12-finish.png`. It stays for `time-finish`, 3.2s.

| What moves | Name | Length, delay and curve |
|---|---|---|
| Light purple opens as a circle | `finish-open` | 0.7s, `cubic-bezier(0.4, 0, 0.2, 1)` |
| The badge spins in | `badge-spin-in` | 1s, after 0.15s, Settle |
| "Nice job!" rises | `rise-in` | 0.4s, after 0.45s, ease-out |
| The number rises | `rise-in` | 0.3s, after 0.55s, ease-out |
| Confetti bursts | `burst-in-1` to `burst-in-4` | 0.8s, after 0.55s, `cubic-bezier(0.2, 0.8, 0.3, 1)` |
| The category shapes pop in | `shape-pop-in` | `time-enter`, 0.09s apart, from 0.75s, Settle |
| It closes in a circle into the middle of the ring on 12 | `finish-close` | 0.6s, `cubic-bezier(0.5, 0, 0.3, 1)` |

**Reduced motion:** skip 11. Go to 12 and say the result.

## The later reviews' ending: 38, 42 and 41

Frames: `motion/38-to-12-later-finish.png`

| Step | Stays for | Badge |
|---|---|---|
| 38 | `time-finish-count`, 2.2s | "10 purchases reviewed" |
| 42 | `time-finish-worth`, 2.4s | "6 were worth it" |
| 41 | `time-finish-stats`, 3.8s | "$278.39 was well spent" |
| To 12 | `time-finish-leave`, 1.1s | Glides into the ring |

| Step | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 38 | It opens like 11: circle, badge, confetti, shapes, number | As in 11 | As in 11 |
| 38, 42, 41 | The shapes circle the badge | `ring-turn` | 16s a turn, linear, loops. It never restarts between steps |
| 38, 42, 41 | Each icon stays upright | `counter-turn` | 16s a turn, linear, loops |
| 42, 41 | The old words shrink away | `finish-count-out` | 0.2s, ease-in |
| 42, 41 | The new number lands | `finish-count-in` | 0.5s, after 0.16s, `cubic-bezier(0.3, 1.25, 0.5, 1)` |
| 42, 41 | Its words rise | `rise-in` | 0.4s, after 0.32s, ease-out |
| 42, 41 | The badge swells a little | `finish-badge-glide`, then `finish-badge-glide-2` | 0.7s, Settle |
| 42 | "Nice job!" rises, and stays | `rise-in` | 0.45s, after 0.3s, ease-out |
| To 12 | Shapes shrink away | `finish-shape-out` | 0.35s, ease-in |
| To 12 | Confetti and Skip fade | `finish-fade-out` | 0.3s, ease-out |
| To 12 | "Nice job!" lifts away | `finish-heading-out` | 0.3s, ease-in |
| To 12 | The background fades, showing 12 | `finish-fade-out` | 0.6s, after 0.32s, ease-in-out |
| To 12 | The badge glides to the middle of the ring and fades | `finish-badge-out` | 0.85s, after 0.15s, `cubic-bezier(0.45, 0, 0.2, 1)` |
| To 12 | The badge's words go with it | `finish-text-out` | Same as the badge |

**Reduced motion:** skip all three. Go to 12 and say the result.

## Dashboard: 12, 29, 31, 34 and 40

| Screen | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 12, 29, 34, 40 | Three little cards hover above the bank, about 5px | `card-hover` | 2.4s, 2.2s after 0.4s, and 2.3s after 0.2s, ease-in-out. Each plays twice, so all are still after 5 seconds |
| 31 | The page slides in over the dashboard | `page-slide-in` | 0.28s, Settle |

The ring doesn't animate. After a rating changes, it's already updated when people see it.

## Not used now

`motion.css` still has older animations. Don't use them in new work, and only delete one after checking that nothing in the app uses it.

- `ring-speed-up-look-back`, `ring-gather`, `check-card-leave`, `cards-part-left`, `cards-part-right`, `cards-join-left`, `cards-join-right`
- `bar-grow`, `gauge-knob-sweep`, `ring-chart-turn-in`
- Everything that starts with `lock-`
