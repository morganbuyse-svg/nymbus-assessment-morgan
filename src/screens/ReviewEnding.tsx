import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Dispatch } from "react";
import {
  amountFontSize,
  endingAnnouncement,
  endingCopy,
  endingSteps,
  endingSummary,
  type EndingStep,
} from "../domain/ending";
import { badgeOffset, measureRingMiddle, ringMiddleY } from "../domain/endingTarget";
import type { Action, Purchase, ReviewState } from "../domain/types";
import "../../design-reference/motion.css";
import "../styles/components.css";
import "../styles/review-ending.css";
import { QuietPill } from "../ui/Buttons";
import { CategoryBadge } from "../ui/CategoryBadge";
import { MenuRow } from "../ui/MenuRow";
import { useReducedMotion } from "../ui/useReducedMotion";
import { WhiteBadge } from "../ui/WhiteBadge";
import { useEndingTimeline } from "./review/useEndingTimeline";

interface ReviewEndingProps {
  state: ReviewState;
  dispatch: Dispatch<Action>;
  purchases: readonly Purchase[];
}

interface Piece {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  rotate: number;
  burst: 1 | 2 | 3 | 4;
}

/** The one confetti burst, with positions, sizes and colors from the 4.6 page. */
const CONFETTI: readonly Piece[] = [
  { x: 357, y: 267, w: 10, h: 30, color: "--category-dining", rotate: 12, burst: 1 },
  { x: 368, y: 319, w: 16, h: 16, color: "--category-shopping", rotate: 149, burst: 2 },
  { x: 357, y: 368, w: 12, h: 24, color: "--category-going-out", rotate: 22, burst: 3 },
  { x: 312, y: 414, w: 12, h: 24, color: "--category-coffee", rotate: 141, burst: 4 },
  { x: 303, y: 483, w: 12, h: 24, color: "--worth-it", rotate: 57, burst: 1 },
  { x: 250, y: 503, w: 12, h: 24, color: "--brand-violet", rotate: 147, burst: 2 },
  { x: 206, y: 485, w: 12, h: 24, color: "--category-dining", rotate: 11, burst: 3 },
  { x: 165, y: 493, w: 16, h: 16, color: "--category-shopping", rotate: 36, burst: 4 },
  { x: 123, y: 496, w: 10, h: 30, color: "--category-going-out", rotate: 46, burst: 1 },
  { x: 96, y: 484, w: 12, h: 24, color: "--category-coffee", rotate: 95, burst: 2 },
  { x: 57, y: 452, w: 10, h: 30, color: "--worth-it", rotate: 15, burst: 3 },
  { x: 27, y: 378, w: 10, h: 30, color: "--brand-violet", rotate: 109, burst: 4 },
  { x: 10, y: 325, w: 16, h: 16, color: "--category-dining", rotate: 92, burst: 1 },
  { x: -5, y: 285, w: 10, h: 30, color: "--category-shopping", rotate: 62, burst: 2 },
  { x: 16, y: 247, w: 16, h: 16, color: "--category-going-out", rotate: 87, burst: 3 },
  { x: 40, y: 166, w: 12, h: 24, color: "--category-coffee", rotate: 30, burst: 4 },
  { x: 62, y: 139, w: 16, h: 16, color: "--worth-it", rotate: 38, burst: 1 },
  { x: 102, y: 76, w: 10, h: 30, color: "--brand-violet", rotate: 19, burst: 2 },
  { x: 131, y: 56, w: 16, h: 16, color: "--category-dining", rotate: 87, burst: 3 },
  { x: 175, y: 37, w: 10, h: 30, color: "--category-shopping", rotate: 116, burst: 4 },
  { x: 193, y: 72, w: 16, h: 16, color: "--category-going-out", rotate: 121, burst: 1 },
  { x: 254, y: 83, w: 10, h: 30, color: "--category-coffee", rotate: 79, burst: 2 },
  { x: 308, y: 71, w: 16, h: 16, color: "--worth-it", rotate: 72, burst: 3 },
  { x: 342, y: 121, w: 16, h: 16, color: "--brand-violet", rotate: 5, burst: 4 },
  { x: 352, y: 188, w: 10, h: 30, color: "--category-dining", rotate: 29, burst: 1 },
  { x: 352, y: 230, w: 16, h: 16, color: "--category-shopping", rotate: 33, burst: 2 },
];

/** The endings draw the 24px icon at 46 of the shape's 100, as on the 4.6 and 6.4 pages. */
const ENDING_ICON_SCALE = 46 / 24;
/** 4.6 has places for up to three worth-it category shapes around the badge. */
const SHAPE_SLOTS = 3;
/** 6.4 to 6.6 circle five category shapes, as on 6.4. They stay the same through all three steps. */
const ORBIT_CATEGORIES = ["dining", "coffee", "subscriptions", "shopping", "rides"] as const;
const ORBIT_STEP_DEG = 360 / ORBIT_CATEGORIES.length;
const ORBIT_START_DEG = -54;
const ORBIT_POP_DELAY_S = [0.75, 0.84, 0.93, 1.02, 1.11];

/** Development only: `?hold=4.6`, `?hold=6.4`, `?hold=6.5` or `?hold=6.6` draws that step still, for the visual check. */
const HOLD_STEPS: Record<string, EndingStep> = { "4.6": "first", "6.4": "count", "6.5": "worth", "6.6": "stats" };
function readHold(): EndingStep | null {
  if (!import.meta.env.DEV || typeof window === "undefined") return null;
  return HOLD_STEPS[new URLSearchParams(window.location.search).get("hold") ?? ""] ?? null;
}

/**
 * 4.6 after the First review, and 6.4 to 6.6 after a Later review. One `light-purple` picture drawn over the
 * Dashboard, which stays mounted underneath. The drawn picture is hidden from screen readers; each step's
 * words go to a polite live region instead. With reduced motion nothing is drawn: the result is announced
 * and the ending ends.
 */
export function ReviewEnding(props: ReviewEndingProps) {
  if (!props.state.ending) return null;
  return <Ending {...props} kind={props.state.ending} />;
}

function Ending({ state, dispatch, purchases, kind }: ReviewEndingProps & { kind: "first" | "later" }) {
  const reducedMotion = useReducedMotion();
  const hold = useMemo(readHold, []);
  const summary = useMemo(
    () => endingSummary(state.review, state.ratings, purchases),
    [state.review, state.ratings, purchases],
  );
  const steps = useMemo(() => endingSteps(kind, summary), [kind, summary]);
  const announcement = useMemo(() => endingAnnouncement(kind, summary), [kind, summary]);
  const timeline = useEndingTimeline({
    kind,
    steps,
    reduced: reducedMotion,
    announcement,
    hold,
    onEnd: () => dispatch({ type: "endEnding" }),
  });
  const { index, swapping, leaving, skipped } = timeline;
  const still = Boolean(hold);
  const rootRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  /** Pixels measured when the ending starts to leave: the ring's middle (First) or how far the badge moves (Later). */
  const [measured, setMeasured] = useState<{ ringMiddle?: number; by?: number }>({});

  // When the ending starts to leave, measure where the middle of the graph is on the Dashboard right now.
  // A layout effect runs before the animation starts, so the first frame already uses the measured point.
  useLayoutEffect(() => {
    if (!leaving) return;
    const root = rootRef.current;
    if (!root) return;
    const middle = ringMiddleY(measureRingMiddle(), window.innerHeight);
    if (kind === "first") {
      setMeasured({ ringMiddle: middle - root.getBoundingClientRect().top });
      return;
    }
    const badge = badgeRef.current?.getBoundingClientRect();
    const badgeMiddle = badge ? badge.top + badge.height / 2 : 0;
    setMeasured({ by: badgeOffset(middle, badgeMiddle) });
  }, [leaving, kind]);

  if (skipped) return null;

  const step = steps[Math.min(index, steps.length - 1)] ?? "first";
  const copy = endingCopy(step, summary);
  const play = !still;
  const swell = index === 1 ? " ending__swell--glide-1" : index === 2 ? " ending__swell--glide-2" : "";
  const swellClass =
    `ending__swell ending__swell--${step}` +
    (index === 0 ? " ending__swell--entry" : " ending__swell--swapped") +
    (swapping ? " ending__swell--out" : "") +
    swell;
  const amountStyle: CSSProperties | undefined =
    step === "stats" ? ({ "--amount-size": `${amountFontSize(copy.number)}px` } as CSSProperties) : undefined;

  return (
    <div
      ref={rootRef}
      className={
        `ending ending--${kind}` +
        (play ? " ending--play" : " is-still is-paused") +
        (leaving ? " ending--leaving" : "")
      }
      style={measured.ringMiddle === undefined ? undefined : ({ "--ring-middle": `${measured.ringMiddle}px` } as CSSProperties)}
      data-testid="review-ending"
      data-step={step}
    >
      <div className="ending__picture" data-part="picture-full">
        <div className="ending__menu">
          <MenuRow overPicture right={<QuietPill onClick={timeline.skip}>Skip</QuietPill>} />
        </div>
        <div className="ending__bg" aria-hidden="true" />
        <span className="ending__sheen" aria-hidden="true" />
        <div className="ending__art" aria-hidden="true">
          <div
            className="ending__stage"
            style={measured.by === undefined ? undefined : ({ "--by": `${measured.by}px` } as CSSProperties)}
          >
            <div className="ending__confetti" data-testid="ending-confetti">
              {CONFETTI.map((c, i) => (
                <span
                  key={i}
                  className={`ending__piece ending__piece--burst-${c.burst}`}
                  style={
                    {
                      left: c.x,
                      top: c.y,
                      width: c.w,
                      height: c.h,
                      borderRadius: c.w === 16 ? 8 : 6,
                      background: `var(${c.color})`,
                      "--piece-rotate": `${c.rotate}deg`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
            <div className="ending__badge" ref={badgeRef}>
              <div key={index} className={swellClass} style={amountStyle}>
                <WhiteBadge count={copy.number} words={copy.words} />
              </div>
            </div>
            {kind === "first"
              ? summary.categories.slice(0, SHAPE_SLOTS).map((category, i) => (
                  <span key={category} className={`ending__shape ending__shape--${i + 1}`}>
                    <CategoryBadge category={category} size={84} iconScale={ENDING_ICON_SCALE} />
                  </span>
                ))
              : ORBIT_CATEGORIES.map((category, i) => {
                  const angle = ORBIT_START_DEG + i * ORBIT_STEP_DEG;
                  return (
                    <span
                      key={category}
                      className="ending__orbit ring-turn"
                      data-testid="ending-orbit"
                      style={{ "--ring-angle": `${angle}deg` } as CSSProperties}
                    >
                      <span
                        className="ending__orbit-arm counter-turn"
                        style={{ "--card-angle": `${-angle}deg` } as CSSProperties}
                      >
                        <span
                          className="ending__shape"
                          style={{ "--pop-delay": `${ORBIT_POP_DELAY_S[i]}s` } as CSSProperties}
                        >
                          <CategoryBadge category={category} size={84} iconScale={ENDING_ICON_SCALE} />
                        </span>
                      </span>
                    </span>
                  );
                })}
          </div>
          {copy.heading && <h1 className="ending__heading">{copy.heading}</h1>}
        </div>
      </div>
      <div className="ending__live" aria-live="polite">
        {copy.spoken}
      </div>
    </div>
  );
}
