import { useEffect, useState } from "react";

/** Wait and length of the hint, from design-reference/animations.md (0.5s after the screen opens, then 4.2s). */
export const HINT_DELAY_MS = 500;
export const HINT_LENGTH_MS = 4200;

interface SwipeHintOptions {
  /** True on the first card of the First review, with nothing rated and the hint not yet seen. */
  eligible: boolean;
  /** Called once, when the hint stops (touch, key, or the end of the hint). */
  onSeen(): void;
}

/**
 * The swipe hint on the first card of the First review: the card sways, the labels and tiles light up, once.
 * The first touch or key stops it. Either way it is marked seen, so it never plays again.
 * Returns whether the hint is playing now. Under reduced motion, pass `eligible: false`.
 */
export function useSwipeHint({ eligible, onSeen }: SwipeHintOptions): boolean {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!eligible) {
      setPlaying(false);
      return;
    }
    setPlaying(true);
    let stopped = false;
    const stop = () => {
      if (stopped) return;
      stopped = true;
      setPlaying(false);
      onSeen();
    };
    const timer = window.setTimeout(stop, HINT_DELAY_MS + HINT_LENGTH_MS);
    window.addEventListener("pointerdown", stop);
    window.addEventListener("touchstart", stop);
    window.addEventListener("keydown", stop);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("keydown", stop);
    };
    // onSeen is stable enough: a changed callback must not restart the hint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eligible]);

  return playing && eligible;
}
