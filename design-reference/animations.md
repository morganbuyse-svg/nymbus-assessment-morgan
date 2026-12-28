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
| A screen that just swaps appears: the dashboard, the review card screen (4.3 to 4.5, 6.1 to 6.3), the loading screen, the problem screens (3.2 to 3.5) and 3.1 | `screen-fade-in` (opacity only, in `app-frame.css`) | `time-exit`, settle | The screen shows straight away |

## 1. Welcome

| Screen | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 1.1 | The spiral opens and turns | `spiral-open` | `time-welcome`, `cubic-bezier(0.2, 0.7, 0.2, 1)` |
| 1.1 | 35 cards fly out from the middle | `card-deal` | 1.25s each, about 0.03s apart, Settle |
| 1.1 | The ring keeps turning | `ring-turn` | 90s a turn, linear, loops |
| 1.2 | The ring keeps turning, a little faster | `ring-turn` | 60s a turn, linear, loops. It carries on from 1.1's angle |
| 1.3 | The ring keeps turning, faster again | `ring-turn` | 27s a turn, linear, loops. It carries on from 1.2's angle |
| 1.1, 1.2, 1.3 | Each card drifts a little | `card-float` | 3.3 to 5.8s, ease-in-out, back and forth, loops |
| 1.2, 1.3 | The background fades to the new one | `background-fade` | 0.7s, ease-out |
| 1.2 | The ring speeds up, then settles | `ring-speed-up-intro` | `time-carry`, `ease-carry` |
| 1.2 | One large card lands | `card-land` | 0.8s, after 0.35s, Settle |
| 1.2 | The large card turns slowly the other way | `counter-turn` | 45s a turn, linear, loops |
| 1.2 | The lime check pops onto its corner | `shape-pop-in` | `time-enter`, after 1s, Settle |
| 1.3 | The ring speeds up again | `ring-speed-up-transform` | `time-carry`, `ease-carry` |
| 1.3 | The ring's cards fly into the middle | `gather-into-deck` | `time-gather` each, 0.022s apart, from 0.15s, `ease-gather` |
| 1.3 | Eight cards fan out | `bloom-fan-out` | 0.75s each, 0.04s apart, from 1s, `cubic-bezier(0.3, 1.25, 0.5, 1)` |
| 1.3 | The eight cards turn as one | `bloom-turn` | 48s a turn, linear, loops |
| 1.3 | The white badge spins in | `badge-spin-in` | 0.9s, after 1.1s, Settle |
| 1.3 | The heart beats once | `heart-beat` | 1s, after 1.55s, Settle |
| 1.3 | A light runs around the badge | `badge-glint` | 1.5s, after 2.3s, `cubic-bezier(0.45, 0.05, 0.4, 1)` |
| 1.3 | Three small sparkles | `badge-sparkle` | 0.75s, after 3.65s, 3.75s and 3.82s, ease-out |
| 1.3 | The badge turns slowly | `badge-turn` | 60s a turn, linear, loops |

**Arriving on 1.3:** the big card and its check from 1.2 shrink into the deck with the ring's cards (`intro-big-join`, in `intro.css`, with the same length, delay and curve as `gather-into-deck`). The ring's cards are fully opaque while they gather.

**Leaving 1.3 for 2.1:** the badge winds back, then grows to fill the screen (`launch-grow`, `time-launch`, `cubic-bezier(0.6, -0.3, 0.75, 0.6)`). The cards burst outward with it (`launch-burst`, `time-launch`, `ease-launch`).

**Reduced motion:** the pause button is hidden, and "Let's go" opens 2.1 straight away.

## 2. Onboarding, and 3.1 Plaid: Connect your bank

| Screen | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 2.1 | The screen opens from the middle in a circle, only when coming from 1.3 | `circle-reveal` | 0.75s, `cubic-bezier(0.4, 0.2, 0.2, 1)` |
| 2.1 | The tiles rise in turn, only when coming from 1.3 | `tile-rise` | 0.45s each, 0.035s apart, from 0.18s, `cubic-bezier(0.3, 1.5, 0.5, 1)` |
| 2.1, 2.2 | A picked tile grows 3% | Transition on transform | 0.35s, `cubic-bezier(0.3, 1.6, 0.5, 1)` |
| 3.1 | Four cards stream out of the bank | `card-from-bank` | 0.9s each, after 0.15s, 0.35s, 0.55s and 0.75s, Settle |
| 3.1 | The three points pop in | `shape-pop-in` | `time-enter`, after 0.95s, 1.1s and 1.25s, Settle |

## 4.1 and 4.2 First review: Categorizing purchases, and Ready to start

Frames: `motion/4.1-to-4.2-first-review-lock-closes.png`

| Screen | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 4.1 | The badge spins in | `badge-spin-in` | 0.8s, Settle |
| 4.1 | The badge turns slowly | `badge-turn` | 60s a turn, linear, loops |
| 4.1 | White cards drop into the lock | `sort-card-in` | 2.7s each, one every 0.9s, linear, loops |
| 4.1 | The lock swells as each card lands | `sort-lock-swell` | 0.9s, after 0.1s, ease-in-out, loops |
| 4.1 | The shackle bobs | `sort-shackle-bob` | 1.8s, ease-in-out, loops |
| 4.1 | Category shapes pop out from behind the badge | `sort-shape-out` | 0.75s each, 0.4s apart, from 0.7s, `cubic-bezier(0.3, 1.45, 0.5, 1)` |
| 4.1, 4.2 | The shapes circle the badge, upright | `sort-orbit` | 44s a turn, linear, loops |
| 4.2 | The lock clicks shut | `sort-shackle-shut` | 0.28s, `cubic-bezier(0.5, 0, 0.3, 1)` |
| 4.2 | The lock shrinks away | `sort-lock-done` | 0.9s, `cubic-bezier(0.4, 0, 0.4, 1)` |
| 4.2 | The number lands | `count-land` | 0.55s, after 0.85s, `cubic-bezier(0.3, 1.5, 0.5, 1)` |
| 4.2 | Three small sparkles | `badge-sparkle` | 0.8s, after 1.25s, 1.4s and 1.5s, ease-out |
| 4.2 | The heading, text and button rise | `rise-in` | 0.4s, after 0.95s, 1s and 1.05s, ease-out |

**Reduced motion:** the badge, the open lock and all six shapes are still, and there are no cards.

## Rating a purchase: 4.3 to 4.5, and 6.1 to 6.3

Frames: `motion/4.5-first-review-leaving-one-out.png`

| What moves | Name | Length, delay and curve | Reduced motion |
|---|---|---|---|
| A new card's shape pops in | `shape-pop-in` | `time-enter`, Settle | Still |
| Then it swells to 1.05 and back | `shape-breathe` | 2s, after 0.6s, ease-in-out, plays twice | Still |
| The card follows the finger | `shapeTransform` in `helpers.js` | No delay. It tilts 1 degree for every 18px | Same. It follows the finger |
| The label shows while dragging | Transition on opacity | 0.15s | No fade |
| The matching button grows up to 6%, and its shape turns up to 24 degrees | Transition on transform | 0.3s, `cubic-bezier(0.3, 1.4, 0.5, 1)` | Only the color changes |
| A rated card leaves toward its choice | `review-card-exit` | `time-rate-exit` (0.55s), `ease-rate-exit`. Solid for the first half, then it fades. Its label shows until the card is gone | The next card replaces it |
| A short drag springs back | Transition on transform | `time-exit` (0.3s), `ease-exit` | Jumps back |
| Left out: the card feeds through the shredder | `shred-feed` | `time-shred`, `ease-shred` | The next card replaces it |
| Left out: 14 clippings pop up and fall | `paper-clipping` | `time-clippings`, up to 0.15s apart | None |

**The swipe hint,** on the first card of the first review only. All five play together, once, for 4.2s after 0.5s, with `cubic-bezier(0.45, 0, 0.25, 1)`: `practice-card-sway`, `practice-label-right`, `practice-label-left`, `practice-button-right` and `practice-button-left`. The first touch or key stops them.

## 4.6 First review: Ending

Frames: `motion/4.6-to-5.1-first-review-ending.png`. It stays for `time-finish`, 3.2s.

| What moves | Name | Length, delay and curve |
|---|---|---|
| Light purple opens as a circle | `finish-open` | 0.7s, `cubic-bezier(0.4, 0, 0.2, 1)` |
| The badge spins in | `badge-spin-in` | 1s, after 0.15s, Settle |
| "Nice job!" rises | `rise-in` | 0.4s, after 0.45s, ease-out |
| The number rises | `rise-in` | 0.3s, after 0.55s, ease-out |
| Confetti bursts | `burst-in-1` to `burst-in-4` | 0.8s, after 0.55s, `cubic-bezier(0.2, 0.8, 0.3, 1)` |
| The category shapes pop in | `shape-pop-in` | `time-enter`, 0.09s apart, from 0.75s, Settle |
| It closes in a circle into the middle of the ring on 5.1 | `finish-close` | 0.6s, `cubic-bezier(0.5, 0, 0.3, 1)` |

**Reduced motion:** skip 4.6. Go to 5.1 and say the result.

## 6.4 to 6.6 Later reviews: Ending

Frames: `motion/6.4-to-5.1-later-reviews-ending.png`

| Step | Stays for | Badge |
|---|---|---|
| 6.4 | `time-finish-count`, 2.2s | "10 purchases reviewed" |
| 6.5 | `time-finish-worth`, 2.4s | "6 were worth it" |
| 6.6 | `time-finish-stats`, 3.8s | "$278.39 was well spent" |
| To 5.1 | `time-finish-leave`, 1.1s | Glides into the ring |

| Step | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 6.4 | It opens like 4.6: circle, badge, confetti, shapes, number | As in 4.6 | As in 4.6 |
| 6.4, 6.5, 6.6 | The shapes circle the badge | `ring-turn` | 16s a turn, linear, loops. It never restarts between steps |
| 6.4, 6.5, 6.6 | Each icon stays upright | `counter-turn` | 16s a turn, linear, loops |
| 6.5, 6.6 | The old words shrink away | `finish-count-out` | 0.2s, ease-in |
| 6.5, 6.6 | The new number lands | `finish-count-in` | 0.5s, after 0.16s, `cubic-bezier(0.3, 1.25, 0.5, 1)` |
| 6.5, 6.6 | Its words rise | `rise-in` | 0.4s, after 0.32s, ease-out |
| 6.5, 6.6 | The badge swells a little | `finish-badge-glide`, then `finish-badge-glide-2` | 0.7s, Settle |
| 6.5 | "Nice job!" rises, and stays | `rise-in` | 0.45s, after 0.3s, ease-out |
| To 5.1 | Shapes shrink away | `finish-shape-out` | 0.35s, ease-in |
| To 5.1 | Confetti and Skip fade | `finish-fade-out` | 0.3s, ease-out |
| To 5.1 | "Nice job!" lifts away | `finish-heading-out` | 0.3s, ease-in |
| To 5.1 | The background fades, showing 5.1 | `finish-fade-out` | 0.6s, after 0.32s, ease-in-out |
| To 5.1 | The badge glides to the middle of the ring and fades | `finish-badge-out` | 0.85s, after 0.15s, `cubic-bezier(0.45, 0, 0.2, 1)` |
| To 5.1 | The badge's words go with it | `finish-text-out` | Same as the badge |

**Reduced motion:** skip all three. Go to 5.1 and say the result.

## 5. Dashboard, and 3.7 Plaid: Bank needs a fresh login

| Screen | What moves | Name | Length, delay and curve |
|---|---|---|---|
| 3.7, 5.1, 5.2, 5.3 | Three little cards hover above the bank, about 5px | `card-hover` | 2.4s, 2.2s after 0.4s, and 2.3s after 0.2s, ease-in-out. Each plays twice, so all are still after 5 seconds |
| 5.4 | The page slides in over the dashboard | `page-slide-in` | 0.28s, Settle |

The ring doesn't animate. After a rating changes, it's already updated when people see it.

## Not used now

`motion.css` still has older animations. Don't use them in new work, and only delete one after checking that nothing in the app uses it.

- `ring-speed-up-look-back`, `ring-gather`, `check-card-leave`, `cards-part-left`, `cards-part-right`, `cards-join-left`, `cards-join-right`
- `bar-grow`, `gauge-knob-sweep`, `ring-chart-turn-in`
- Everything that starts with `lock-`
