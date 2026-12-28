import { useCallback, useEffect, useRef, useState } from "react";
import type { EndingStep } from "../../domain/ending";
import type { ReviewKind } from "../../domain/types";

/** The stay times in tokens.css, in milliseconds. A test compares this table to the file, because jsdom has no tokens. */
export const TIME_FALLBACK_MS = {
  "--time-finish": 3200,
  "--time-finish-count": 2200,
  "--time-finish-worth": 2400,
  "--time-finish-stats": 3800,
  "--time-finish-leave": 1100,
} as const;

export type EndingTimeToken = keyof typeof TIME_FALLBACK_MS;

/** Old words shrink away (`finish-count-out`), in milliseconds. */
export const SWAP_MS = 200;
/** The circle closing into the ring (`finish-close`), in milliseconds. */
export const CLOSE_MS = 600;

/** Reads a `--time-*` token such as "2.2s" from the page, and falls back to the table when it is not there. */
export function readTime(token: EndingTimeToken): number {
  if (typeof document !== "undefined") {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    const m = raw.match(/^([\d.]+)(ms|s)$/);
    if (m) return Math.round(parseFloat(m[1]) * (m[2] === "s" ? 1000 : 1));
  }
  return TIME_FALLBACK_MS[token];
}

const STAY: Record<EndingStep, EndingTimeToken> = {
  first: "--time-finish",
  count: "--time-finish-count",
  worth: "--time-finish-worth",
  stats: "--time-finish-stats",
};

/** The one polite region that outlives the ending, so the result is still spoken after the screen has gone. */
export function announce(text: string): void {
  if (typeof document === "undefined") return;
  let el = document.querySelector<HTMLElement>("[data-ending-announcer]");
  if (!el) {
    el = document.createElement("div");
    el.setAttribute("data-ending-announcer", "");
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");
    Object.assign(el.style, {
      position: "absolute",
      width: "1px",
      height: "1px",
      overflow: "hidden",
      clipPath: "inset(50%)",
    });
    document.body.appendChild(el);
  }
  el.textContent = text;
}

interface Options {
  kind: ReviewKind;
  steps: readonly EndingStep[];
  /** True when the person asked for reduced motion: nothing plays, the result is spoken, and the ending ends. */
  reduced: boolean;
  /** Spoken in one go under reduced motion. */
  announcement: string;
  /** Development only: draw this step still, with no timers. */
  hold: EndingStep | null;
  /** The ending is over: dispatch `endEnding`. */
  onEnd(): void;
}

interface Position {
  index: number;
  /** The old words are shrinking away before the next step. */
  swapping: boolean;
  /** The picture is moving into the dashboard. */
  leaving: boolean;
}

/**
 * Steps through the ending with the token stay times: each step, then the move into the dashboard, then `onEnd`.
 * Skip ends a First review straight away, and sends a Later review into the move.
 */
export function useEndingTimeline({ kind, steps, reduced, announcement, hold, onEnd }: Options) {
  const heldIndex = hold ? Math.max(0, steps.indexOf(hold)) : 0;
  const [pos, setPos] = useState<Position>({ index: heldIndex, swapping: false, leaving: false });
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  const skipped = reduced && !hold;

  useEffect(() => {
    if (!skipped) return;
    announce(announcement);
    endRef.current();
  }, [skipped, announcement]);

  useEffect(() => {
    if (skipped || hold) return;
    const last = pos.index >= steps.length - 1;
    let ms: number;
    let next: () => void;
    if (pos.leaving) {
      ms = kind === "first" ? CLOSE_MS : readTime("--time-finish-leave");
      next = () => endRef.current();
    } else if (pos.swapping) {
      ms = SWAP_MS;
      next = () => setPos({ index: pos.index + 1, swapping: false, leaving: false });
    } else {
      ms = readTime(STAY[steps[pos.index] ?? "first"]);
      next = last
        ? () => setPos({ ...pos, leaving: true })
        : () => setPos({ ...pos, swapping: true });
    }
    const timer = setTimeout(next, ms);
    return () => clearTimeout(timer);
  }, [pos, skipped, hold, kind, steps]);

  const skip = useCallback(() => {
    if (kind === "first") endRef.current();
    else setPos((p) => (p.leaving ? p : { ...p, swapping: false, leaving: true }));
  }, [kind]);

  return { ...pos, skip, skipped };
}
