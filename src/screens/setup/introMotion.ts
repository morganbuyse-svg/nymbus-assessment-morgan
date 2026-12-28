import type { IntroScreenId } from "../../setup/introReducer";

/**
 * One animation as `design-reference/animations.md` lists it.
 * Times are in seconds. `delay` is 0 when the doc gives none.
 */
export interface IntroAnimation {
  /** Keyframe name in motion.css. */
  name: string;
  /** Length of one play. For a loop, the length of one turn or one back-and-forth. */
  duration: number;
  /** Start delay. A list when the doc gives several (one per sparkle). */
  delay: number | readonly number[];
  /** CSS timing function, written as the doc writes it. */
  curve: string;
  /** Plays again and again until paused. */
  loops?: boolean;
  /** Several copies of the animation, each starting a little after the last. */
  stagger?: { count?: number; gap: number };
  /** Length is a range, not one value (`duration` is the shortest). */
  durationMax?: number;
}

export type IntroMotionKey = IntroScreenId | "launch";

// Shared lengths and curves (tokens.css, animations.md).
const SETTLE = "cubic-bezier(0.3, 0.8, 0.3, 1)"; // --ease-settle
const EASE_CARRY = "cubic-bezier(0.45, 0, 0.4, 1)"; // --ease-carry
const EASE_GATHER = "cubic-bezier(0.55, 0, 0.75, 0.4)"; // --ease-gather
const EASE_LAUNCH = "cubic-bezier(0.6, -0.2, 0.75, 0.6)"; // --ease-launch
const TIME_WELCOME = 2.7; // --time-welcome
const TIME_CARRY = 1.6; // --time-carry
const TIME_GATHER = 0.7; // --time-gather
const TIME_ENTER = 0.5; // --time-enter
const TIME_LAUNCH = 0.95; // --time-launch

/** The ring and its cards. The doc lists these under 1.1 and says they carry on in 1.2 and 1.3. */
const RING_TURN: IntroAnimation = { name: "ring-turn", duration: 90, delay: 0, curve: "linear", loops: true };
const CARD_FLOAT: IntroAnimation = {
  name: "card-float",
  duration: 3.3,
  durationMax: 5.8,
  delay: 0,
  curve: "ease-in-out",
  loops: true,
};
const BACKGROUND_FADE: IntroAnimation = { name: "background-fade", duration: 0.7, delay: 0, curve: "ease-out" };

/** Animations for each intro screen and the Launch, copied from `animations.md` section 1. */
export const INTRO_MOTION: Record<IntroMotionKey, readonly IntroAnimation[]> = {
  "1.1": [
    { name: "spiral-open", duration: TIME_WELCOME, delay: 0, curve: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
    { name: "card-deal", duration: 1.25, delay: 0, curve: SETTLE, stagger: { count: 35, gap: 0.03 } },
    RING_TURN,
    CARD_FLOAT,
  ],
  "1.2": [
    BACKGROUND_FADE,
    { ...RING_TURN, duration: 60 },
    { name: "ring-speed-up-intro", duration: TIME_CARRY, delay: 0, curve: EASE_CARRY },
    { name: "card-land", duration: 0.8, delay: 0.35, curve: SETTLE },
    { name: "counter-turn", duration: 45, delay: 0, curve: "linear", loops: true },
    { name: "shape-pop-in", duration: TIME_ENTER, delay: 1, curve: SETTLE },
  ],
  "1.3": [
    BACKGROUND_FADE,
    { ...RING_TURN, duration: 27 },
    { name: "ring-speed-up-transform", duration: TIME_CARRY, delay: 0, curve: EASE_CARRY },
    {
      name: "gather-into-deck",
      duration: TIME_GATHER,
      delay: 0.15,
      curve: EASE_GATHER,
      stagger: { gap: 0.022 },
    },
    {
      name: "bloom-fan-out",
      duration: 0.75,
      delay: 1,
      curve: "cubic-bezier(0.3, 1.25, 0.5, 1)",
      stagger: { count: 8, gap: 0.04 },
    },
    { name: "bloom-turn", duration: 48, delay: 0, curve: "linear", loops: true },
    { name: "badge-spin-in", duration: 0.9, delay: 1.1, curve: SETTLE },
    { name: "heart-beat", duration: 1, delay: 1.55, curve: SETTLE },
    { name: "badge-glint", duration: 1.5, delay: 2.3, curve: "cubic-bezier(0.45, 0.05, 0.4, 1)" },
    { name: "badge-sparkle", duration: 0.75, delay: [3.65, 3.75, 3.82], curve: "ease-out" },
    { name: "badge-turn", duration: 60, delay: 0, curve: "linear", loops: true },
  ],
  launch: [
    { name: "launch-grow", duration: TIME_LAUNCH, delay: 0, curve: "cubic-bezier(0.6, -0.3, 0.75, 0.6)" },
    { name: "launch-burst", duration: TIME_LAUNCH, delay: 0, curve: EASE_LAUNCH },
  ],
};
