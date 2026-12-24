import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import "../../../design-reference/motion.css";
import "../../styles/components.css";
import "../../styles/ui.css";
import "./intro.css";
import { BADGE_PATH } from "../../ui/badgeShape";
import { BackIcon, CategoryIcon, CheckIcon, CrossIcon } from "../../ui/icons";
import { MenuRow } from "../../ui/MenuRow";
import { useReducedMotion } from "../../ui/useReducedMotion";
import type { SetupScreenProps } from "./types";

export type IntroStep = 1 | 2 | 3 | 4;

/** Words and buttons from design-reference/screens.md, sections 01 to 04. */
export const INTRO_COPY: Record<IntroStep, { heading: string; button: string }> = {
  1: { heading: "There\u2019s so much in the world. What matters is what\u2019s worth it to you.", button: "Get started" },
  2: { heading: "Take hold of your finances by identifying your values.", button: "Show me how" },
  3: { heading: "Take a close look at what you chose to buy", button: "Continue" },
  4: { heading: "And see how your life and finances can transform", button: "Start my transformation" },
};

/** Seconds a turn of the ring takes on each screen, and how far the ring has been carried by then. */
const RING_TIME: Record<IntroStep, number> = { 1: 90, 2: 60, 3: 40, 4: 27 };
const CARRY_DEG: Record<IntroStep, number> = { 1: 0, 2: 32, 3: 80, 4: 144 };
const RING_OPACITY: Record<IntroStep, number> = { 1: 1, 2: 0.55, 3: 0.4, 4: 0 };
const RING_SPEED: Record<IntroStep, number> = { 1: 1, 2: 1.25, 3: 1.5, 4: 1.73 };
const CARD_TURN_SECONDS = 45;
const LAUNCH_MS = 950;

const RING_COLORS = [
  "var(--category-rides)", "var(--category-coffee)", "var(--worth-it)", "var(--category-shopping)",
  "var(--category-going-out)", "var(--surface)", "var(--brand-sky)",
];
const RING_ICONS = ["coffee", "shopping", "subscriptions", "going-out", "dining", "health", "rides", "travel", "housing", "groceries"];
const RING_CARDS = Array.from({ length: 20 }, (_, i) => {
  const angle = i * 30;
  const radius = 30 + i * 13;
  const scale = 0.22 + i * 0.045;
  const rad = (angle * Math.PI) / 180;
  return {
    place: `translate(${(radius * Math.sin(rad)).toFixed(1)}px, ${(-radius * Math.cos(rad)).toFixed(1)}px) rotate(${angle}deg) scale(${scale.toFixed(3)})`,
    color: RING_COLORS[i % RING_COLORS.length],
    icon: RING_ICONS[i % RING_ICONS.length],
    delay: i * 0.02,
    floatTime: 3.3 + (i % 5) * 0.6,
  };
});

/** The bloom behind the badge on screen 04: eight cards, each a different size. */
const BLOOM = [
  { turn: 0, w: 78, h: 120, reach: 150, tilt: 8, color: "var(--category-coffee)" },
  { turn: 47, w: 60, h: 104, reach: 134, tilt: -6, color: "var(--category-rides)" },
  { turn: 88, w: 92, h: 126, reach: 160, tilt: 12, color: "var(--brand-sky)" },
  { turn: 137, w: 66, h: 100, reach: 130, tilt: -9, color: "var(--surface)" },
  { turn: 181, w: 84, h: 132, reach: 154, tilt: 6, color: "var(--category-shopping)" },
  { turn: 228, w: 58, h: 108, reach: 140, tilt: 14, color: "var(--brand-violet)" },
  { turn: 270, w: 90, h: 112, reach: 146, tilt: -7, color: "var(--category-rides)" },
  { turn: 318, w: 64, h: 122, reach: 157, tilt: 10, color: "var(--brand-sky)" },
];

interface View {
  step: IntroStep;
  /** Arrived by going back: show the finished picture with no replay. */
  still: boolean;
  /** Swaps between two identical keyframes so the ring restarts its turn from the new angle. */
  flip: boolean;
  ringAngle: number;
  cardAngle: number;
}

function BadgeShape() {
  return (
    <svg viewBox="0 0 200 200" width="180" height="180" aria-hidden="true">
      <path d={BADGE_PATH} fill="var(--sheen-lime)" />
      <path d={BADGE_PATH} fill="var(--sheen-worth-it)" />
    </svg>
  );
}

/** Screens 01 to 04. One mounted scene, so the ring never restarts between screens. */
export function IntroScene({ record, updateRecord, navigate, initialStep = 1 }: SetupScreenProps & { initialStep?: IntroStep }) {
  const reduced = useReducedMotion();
  const paused = record.motionPaused;
  const [view, setView] = useState<View>({ step: initialStep, still: false, flip: false, ringAngle: 0, cardAngle: -6 });
  const [entrance, setEntrance] = useState(initialStep === 1);
  const [launching, setLaunching] = useState(false);
  const { step, still } = view;
  const motionOff = reduced || paused;

  // Where the ring and the card are now, so the next screen starts exactly there.
  const clock = useRef({ ring: 0, card: -6, since: Date.now(), stopped: motionOff, seconds: RING_TIME[initialStep] });
  const settle = useCallback(() => {
    const c = clock.current;
    const now = Date.now();
    if (!c.stopped) {
      const dt = (now - c.since) / 1000;
      c.ring = (c.ring + (360 * dt) / c.seconds) % 360;
      c.card = (c.card - (360 * dt) / CARD_TURN_SECONDS) % 360;
    }
    c.since = now;
  }, []);
  useEffect(() => {
    settle();
    clock.current.stopped = motionOff;
  }, [motionOff, settle]);

  const launchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(launchTimer.current), []);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [step]);

  function go(next: IntroStep, back: boolean) {
    settle();
    clock.current.seconds = RING_TIME[next];
    moved.current = true;
    if (next !== 1) setEntrance(false);
    setView((v) => ({ step: next, still: back, flip: !v.flip, ringAngle: clock.current.ring, cardAngle: clock.current.card }));
  }

  function finish() {
    updateRecord((r) => ({ ...r, introDone: true }));
    navigate("05");
  }

  function onPrimary() {
    if (step < 4) return go((step + 1) as IntroStep, false);
    if (reduced || launching) {
      if (!launching) finish();
      return;
    }
    setLaunching(true);
    launchTimer.current = setTimeout(finish, LAUNCH_MS);
  }

  const once = (extra = "") => (still || reduced ? extra : `motion-once ${extra}`.trim());
  const rootClass = ["intro", paused ? "is-paused" : "", still ? "is-still intro--still" : "", launching ? "is-launching intro--launching" : ""]
    .filter(Boolean)
    .join(" ");
  const ringWrapStyle: CSSProperties = {
    transform: `rotate(${CARRY_DEG[step]}deg) scale(${step === 4 ? 0.1 : 1})`,
    opacity: RING_OPACITY[step],
  };
  const spiral = entrance && !reduced;

  return (
    <section data-testid={`setup-screen-0${step}`} data-intro-step={step} className={`setup-screen ${rootClass}`}>
      <div className="intro__picture" data-part="picture-poster">
        {([1, 2, 3, 4] as const).map((n) => (
          <span key={n} aria-hidden="true" className={`intro__bg intro__bg--${n}${n === step ? " is-on" : ""}`} />
        ))}
        <span aria-hidden="true" className="intro__gloss" />
        <div className="intro__scene" aria-hidden="true">
          <div className={`launch-burst`}>
            <div className="intro__origin">
              <div className="bloom-turn" style={{ display: step === 4 ? undefined : "none" }}>
                {step === 4 &&
                  BLOOM.map((b, i) => (
                    <span key={b.turn} style={{ position: "absolute", left: 0, top: 0, transform: `rotate(${b.turn}deg)` }}>
                      <span
                        className={`intro__bloom-card ${once()}`}
                        style={{
                          left: -b.w / 2,
                          top: -b.reach,
                          width: b.w,
                          height: b.h,
                          transformOrigin: `50% ${b.reach}px`,
                          transform: `rotate(${b.tilt}deg)`,
                          animation: still || reduced ? undefined : `bloom-fan-out 0.75s cubic-bezier(0.3, 1.25, 0.5, 1) ${(1 + i * 0.04).toFixed(2)}s backwards`,
                          ["--bloom-color" as string]: b.color,
                        }}
                      />
                    </span>
                  ))}
              </div>
            </div>
            <div className="intro__origin">
              {step === 4 && (
                <>
                  <span className="intro__deck intro__deck--a" />
                  <span className="intro__deck intro__deck--b" />
                </>
              )}
            </div>

            {/* The ring: one element for all four screens. Only its angle, speed and look change. */}
            <div className="intro__origin">
              <div
                className={`intro__ring-wrap${step === 4 ? " intro__ring-wrap--gather" : ""}`}
                style={{ ...ringWrapStyle, ["--ring-speed" as string]: RING_SPEED[step] }}
              >
                <div
                  className={`${spiral ? "motion-once " : ""}`}
                  style={spiral ? { animation: "spiral-open var(--time-welcome) cubic-bezier(0.2, 0.7, 0.2, 1) both" } : undefined}
                >
                  <div
                    className={`ring-turn${view.flip ? " is-flip" : ""}`}
                    style={{ ["--ring-angle" as string]: `${view.ringAngle}deg`, ["--ring-time" as string]: `${RING_TIME[step]}s` }}
                  >
                    {RING_CARDS.map((c, i) => (
                      <span
                        key={i}
                        className={`intro__ring-card${spiral ? " motion-once" : ""}`}
                        style={{
                          transform: c.place,
                          animation: spiral ? `card-deal 0.9s var(--ease-settle) ${c.delay.toFixed(2)}s backwards` : undefined,
                        }}
                      >
                        <span className="card-float" style={{ ["--float-time" as string]: `${c.floatTime}s`, ["--card-color" as string]: c.color }}>
                          <CategoryIcon id={c.icon} size={44} />
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {(step === 2 || step === 3) && (
              <div className="intro__origin">
                <div
                  className="counter-turn"
                  style={{ ["--card-angle" as string]: `${view.cardAngle}deg`, ["--card-angle-end" as string]: `${view.cardAngle}deg` }}
                >
                  {step === 2 && (
                    <div className={once("intro__big")} style={{ animation: still || reduced ? undefined : "card-land 0.8s var(--ease-settle) backwards" }}>
                      <CategoryIcon id="shopping" size={72} />
                      <span className="intro__stamp"><CheckIcon size={26} strokeWidth={3} /></span>
                    </div>
                  )}
                  {step === 3 && !still && !reduced && (
                    <div
                      className="intro__big motion-once"
                      style={{ animation: "check-card-leave 0.9s var(--ease-carry) both" }}
                    >
                      <CategoryIcon id="shopping" size={72} />
                    </div>
                  )}
                </div>
              </div>
            )}
            {step === 3 && (
              <div className="intro__origin">
                <div
                  className={once("intro__pair intro__pair--no")}
                  style={{ animation: still || reduced ? undefined : "cards-part-left 0.8s var(--ease-settle) 0.2s backwards", ["--card-angle-end" as string]: "-6deg" }}
                >
                  <CategoryIcon id="shopping" size={64} />
                  <span className="intro__stamp"><CrossIcon size={26} strokeWidth={3} /></span>
                </div>
                <div
                  className={once("intro__pair intro__pair--yes")}
                  style={{ animation: still || reduced ? undefined : "cards-part-right 0.8s var(--ease-settle) 0.2s backwards", ["--card-angle-end" as string]: "8deg" }}
                >
                  <CategoryIcon id="going-out" size={64} />
                  <span className="intro__stamp"><CheckIcon size={26} strokeWidth={3} /></span>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="intro__origin">
                {!still && !reduced && (
                  <>
                    <span className="intro__pair intro__pair--no motion-once" style={{ animation: "cards-join-left 1.1s var(--ease-settle) both", transform: "none" }} />
                    <span className="intro__pair intro__pair--yes motion-once" style={{ animation: "cards-join-right 1.1s var(--ease-settle) both", transform: "none" }} />
                  </>
                )}
                <div
                  className={`intro__badge launch-badge ${once()}`}
                  style={{ animation: still || reduced ? undefined : "card-land 0.7s var(--ease-settle) 0.9s backwards" }}
                >
                  <div className="badge-turn" style={still || reduced ? { animation: "none" } : undefined}>
                    <BadgeShape />
                  </div>
                  <svg
                    viewBox="0 0 200 200"
                    width="180"
                    height="180"
                    style={{ position: "absolute", inset: 0 }}
                    aria-hidden="true"
                  >
                    <path
                      className="intro__glint badge-glint"
                      d={BADGE_PATH}
                      pathLength={100}
                      style={still || reduced ? undefined : { animation: "badge-glint 1.4s ease-in-out 2s both" }}
                    />
                    <g transform="translate(100 104)">
                      <path
                        className="intro__heart"
                        style={
                          still || reduced
                            ? { animation: "none" }
                            : { transformBox: "fill-box", transformOrigin: "center" }
                        }
                        d="M0 36C-30 14-44 -2-44 -20c0-14 10-24 22-24 9 0 17 5 22 14 5-9 13-14 22-14 12 0 22 10 22 24C44-2 30 14 0 36z"
                        fill="var(--ink)"
                      />
                    </g>
                  </svg>
                </div>
                <div className="intro__grow">
                  <BadgeShape />
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="intro__menu">
          <MenuRow
            overPicture
            left={
              step > 1 ? (
                <button type="button" className="icon-button" aria-label="Back" onClick={() => go((step - 1) as IntroStep, true)}>
                  <BackIcon />
                </button>
              ) : null
            }
            right={
              <>
                {!reduced && (
                  <button
                    type="button"
                    className="intro__pause pause-button"
                    aria-label={paused ? "Play background motion" : "Pause background motion"}
                    aria-pressed={paused}
                    onClick={() => updateRecord((r) => ({ ...r, motionPaused: !r.motionPaused }))}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      {paused ? <path d="M8 5l11 7-11 7z" /> : <path d="M9 5v14M15 5v14" />}
                    </svg>
                  </button>
                )}
                <button type="button" className="intro__skip" onClick={finish}>
                  Skip
                </button>
              </>
            }
          />
        </div>
      </div>
      <div className="intro__body">
        <h1 ref={headingRef} className="intro__heading" tabIndex={-1}>
          {INTRO_COPY[step].heading}
        </h1>
        <div className="intro__actions">
          <button type="button" className="button-primary" onClick={onPrimary} disabled={launching} aria-busy={launching || undefined}>
            {INTRO_COPY[step].button}
          </button>
        </div>
      </div>
    </section>
  );
}

/** The registry uses this for screens 01 to 04, so React keeps one scene mounted across them. */
export function IntroScreen(props: SetupScreenProps) {
  return <IntroScene {...props} />;
}
