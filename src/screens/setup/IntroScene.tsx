import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import { markArrivalFromLaunch } from "../../setup/arrival";
import "../../../design-reference/motion.css";
import "../../styles/components.css";
import "../../styles/ui.css";
import "./intro.css";
import { BADGE_PATH } from "../../ui/badgeShape";
import { BackIcon, CategoryIcon, CheckIcon } from "../../ui/icons";
import { IconButton, PauseButton, PrimaryButton, QuietPill } from "../../ui/Buttons";
import { MenuRow } from "../../ui/MenuRow";
import { useReducedMotion } from "../../ui/useReducedMotion";
import { introReducer, type IntroEffect, type IntroEvent, type IntroScreenId, type IntroState } from "../../setup/introReducer";
import { INTRO_COPY } from "./introCopy";
import { INTRO_RING_CARDS } from "./introScene.data";
import { INTRO_MOTION, type IntroAnimation, type IntroMotionKey } from "./introMotion";
import type { SetupScreenProps } from "./types";

export { INTRO_COPY };

/** Seconds a turn of the ring takes on each screen, and how far the ring has been carried by then. */
/** One named animation from INTRO_MOTION. Throws if the table loses it, so a rename cannot go unnoticed. */
function motion(screen: IntroMotionKey, name: string): IntroAnimation {
  const found = INTRO_MOTION[screen].find((a) => a.name === name);
  if (!found) throw new Error(`INTRO_MOTION has no ${name} for ${screen}`);
  return found;
}
/** `name duration curve delay fill`, as a CSS animation value. */
function animationValue(a: IntroAnimation, delay = typeof a.delay === "number" ? a.delay : 0, fill = "backwards"): string {
  return `${a.name} ${a.duration}s ${a.curve} ${delay}s ${fill}`;
}
const SPIRAL_OPEN = motion("1.1", "spiral-open");
const CARD_DEAL = motion("1.1", "card-deal");
const RING_TURN = motion("1.1", "ring-turn");
const CARD_FLOAT = motion("1.1", "card-float");
const BACKGROUND_FADE = motion("1.2", "background-fade");
const RING_SPEED_UP_INTRO = motion("1.2", "ring-speed-up-intro");
const CARD_LAND = motion("1.2", "card-land");
const COUNTER_TURN = motion("1.2", "counter-turn");
const SHAPE_POP_IN = motion("1.2", "shape-pop-in");
/** Transition value that uses an animation's length and curve (the ring angle is carried, so no keyframes run). */
const speedUpTransition = (a: IntroAnimation) =>
  `transform ${a.duration}s ${a.curve}, opacity ${a.duration}s ${a.curve}`;

const BACKGROUND_FADE_TRANSFORM = motion("1.3", "background-fade");
const RING_SPEED_UP_TRANSFORM = motion("1.3", "ring-speed-up-transform");
const GATHER_INTO_DECK = motion("1.3", "gather-into-deck");
const BLOOM_FAN_OUT = motion("1.3", "bloom-fan-out");
const BLOOM_TURN = motion("1.3", "bloom-turn");
const BADGE_SPIN_IN = motion("1.3", "badge-spin-in");
const HEART_BEAT = motion("1.3", "heart-beat");
const BADGE_GLINT = motion("1.3", "badge-glint");
const BADGE_SPARKLE = motion("1.3", "badge-sparkle");
const BADGE_TURN = motion("1.3", "badge-turn");
/** Where the three sparkles sit, in the badge's 200 x 200 box. One delay each from badge-sparkle. */
const SPARKLES = [
  { x: 20, y: 40, r: 11 },
  { x: 184, y: 66, r: 9 },
  { x: 156, y: 172, r: 12 },
];
const RING_TIME: Record<IntroScreenId, number> = {
  "1.1": RING_TURN.duration,
  "1.2": motion("1.2", "ring-turn").duration,
  "1.3": motion("1.3", "ring-turn").duration,
};
const CARRY_DEG: Record<IntroScreenId, number> = { "1.1": 0, "1.2": 32, "1.3": 144 };
const RING_OPACITY: Record<IntroScreenId, number> = { "1.1": 1, "1.2": 0.42, "1.3": 1 };
const RING_SPEED: Record<IntroScreenId, number> = { "1.1": 1, "1.2": 1.25, "1.3": 1.73 };
const CARD_TURN_SECONDS = COUNTER_TURN.duration;
/** The big card's normal tilt (motion.css: counter-turn starts at -6deg). */
const CARD_START_ANGLE = -6;
const LAUNCH_GROW = motion("launch", "launch-grow");
const LAUNCH_BURST = motion("launch", "launch-burst");
/** The Launch lasts time-launch; the reducer finishes when this timer ends. */
const LAUNCH_MS = Math.round(Math.max(LAUNCH_GROW.duration, LAUNCH_BURST.duration) * 1000);

interface Machine {
  state: IntroState;
  /** Effects from the last event. A new array each time, so the scene acts on each once. */
  effects: IntroEffect[];
}

const RING_CARDS = INTRO_RING_CARDS.map((c) => {
  const transform = (x: number, y: number) => `translate(${x}px, ${y}px) rotate(${c.angle}deg) scale(${c.scale})`;
  return {
    rest: transform(0, 0),
    place: transform(c.x, c.y),
    color: c.color,
    icon: c.icon,
    delay: c.delay,
    floatTime: c.floatTime,
  };
});

/** The bloom behind the badge on screen 1.3: eight cards, all 78 by 120px, 45 degrees apart, in the reference page's order. */
const BLOOM_COLORS = [
  "var(--category-coffee)",
  "var(--category-rides)",
  "var(--category-dining)",
  "var(--category-going-out)",
  "var(--category-shopping)",
  "var(--brand-violet)",
  "var(--card-blue)",
  "var(--card-green)",
];
const BLOOM = BLOOM_COLORS.map((color, i) => ({ turn: i * 45, w: 78, h: 120, reach: 150, tilt: 0, color }));
interface View {
  /** Swaps between two identical keyframes so the ring restarts its turn from the new angle. */
  flip: boolean;
  ringAngle: number;
  cardAngle: number;
}

/** The badge that grows to fill the screen when 1.3 launches setup. White, as screens.md says. A gradient token cannot be an SVG fill. */
function BadgeShape() {
  return (
    <svg viewBox="0 0 200 200" width="200" height="200" aria-hidden="true">
      <path d={BADGE_PATH} fill="var(--surface)" />
    </svg>
  );
}
/** The white badge on 1.3: white fading to --badge-shade at the far corner. */
function WhiteBadgeShape() {
  return (
    <svg viewBox="0 0 200 200" width="200" height="200" aria-hidden="true">
      <defs>
        <linearGradient id="intro-badge-white" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--surface)" />
          <stop offset="0.5" stopColor="var(--surface)" />
          <stop offset="1" stopColor="var(--badge-shade)" />
        </linearGradient>
      </defs>
      <path d={BADGE_PATH} fill="url(#intro-badge-white)" />
    </svg>
  );
}

/** Screens 1.1 to 1.3. One mounted scene, so the ring never restarts between screens. */
export function IntroScene({
  record,
  updateRecord,
  navigate,
  initialScreen = "1.1",
}: SetupScreenProps & { initialScreen?: IntroScreenId }) {
  const reduced = useReducedMotion();
  const paused = record.motionPaused;
  const [machine, send] = useReducer(
    (m: Machine, e: IntroEvent): Machine => introReducer(m.state, e, { reduced }),
    undefined,
    (): Machine => ({
      state: { screen: initialScreen, still: false, phase: "idle", lockedUntil: 0, paused: record.motionPaused },
      effects: [],
    }),
  );
  const { screen: step, still, phase } = machine.state;
  const launching = phase === "launching";
  const [view, setView] = useState<View>({ flip: false, ringAngle: 0, cardAngle: CARD_START_ANGLE });
  const [entrance, setEntrance] = useState(initialScreen === "1.1");
  const [announcement, setAnnouncement] = useState("");
  const motionOff = reduced || paused;

  // Where the ring and the card are now, so the next screen starts exactly there.
  const clock = useRef({ ring: 0, card: CARD_START_ANGLE, since: Date.now(), stopped: motionOff, seconds: RING_TIME[initialScreen] });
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

  // The screen changed: carry the ring's angle across, before the next paint.
  const shown = useRef(step);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  // After a screen change the pointer has not moved over the new button yet, so it does not show its hover color until it does.
  const [calm, setCalm] = useState(false);
  useLayoutEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    settle();
    clock.current.seconds = RING_TIME[step];
    // The big card turns only on 1.2, so it always opens upright at its normal tilt, however long 1.1 lasted.
    if (step === "1.2") clock.current.card = CARD_START_ANGLE;
    moved.current = true;
    setCalm(true);
    if (step !== "1.1") setEntrance(false);
    setView((v) => ({ flip: !v.flip, ringAngle: clock.current.ring, cardAngle: clock.current.card }));
  }, [step, settle]);
  useEffect(() => {
    if (moved.current) headingRef.current?.focus();
  }, [step]);

  // True only when the whole Launch played (not Skip, and not reduced motion). Screen 2.1 opens with motion only then.
  const launchPlayed = useRef(false);
  // The launch runs for LAUNCH_MS, then the reducer finishes. Cleared on unmount.
  useEffect(() => {
    if (!launching) return;
    // Reduced motion turned on during the Launch: skip the rest of it.
    if (reduced) {
      send({ t: "launch-end" });
      return;
    }
    const timer = setTimeout(() => {
      launchPlayed.current = true;
      send({ t: "launch-end" });
    }, LAUNCH_MS);
    return () => clearTimeout(timer);
  }, [launching, reduced]);

  // Act on `finish` once, and only while mounted (effects do not run after unmount).
  const finished = useRef(false);
  useEffect(() => {
    if (finished.current || !machine.effects.some((e) => e.t === "finish")) return;
    finished.current = true;
    updateRecord((r) => ({ ...r, introDone: true }));
    if (launchPlayed.current) markArrivalFromLaunch();
    navigate("2.1");
  }, [machine.effects, updateRecord, navigate]);

  const copy = INTRO_COPY[step];
  const onPrimary = () => send({ t: "forward", now: Date.now() });
  const onBack = () => send({ t: "back", now: Date.now() });
  const onSkip = () => send({ t: "skip" });
  const onTogglePause = () => {
    setAnnouncement(paused ? "Background motion playing" : "Background motion paused");
    send({ t: "toggle-pause" });
    updateRecord((r) => ({ ...r, motionPaused: !r.motionPaused }));
  };

  const once = (extra = "") => (still || reduced ? extra : `motion-once ${extra}`.trim());
  const rootClass = ["intro", reduced ? "is-reduced" : "", paused ? "is-paused" : "", still ? "is-still intro--still" : "", launching ? "is-launching intro--launching" : "", calm ? "intro--calm" : ""]
    .filter(Boolean)
    .join(" ");
  const ringWrapStyle: CSSProperties = {
    transform: `rotate(${CARRY_DEG[step]}deg)`,
    opacity: RING_OPACITY[step],
    // 1.2: the speed change uses ring-speed-up-intro's length and curve. The angle is carried by the transition, not the keyframes.
    ...(step === "1.2" && !still && !reduced ? { transition: speedUpTransition(RING_SPEED_UP_INTRO) } : {}),
    // 1.3: the same, with ring-speed-up-transform's length and curve.
    // The cards are solid while they gather, so the opacity settles at once instead of over the whole carry.
    ...(step === "1.3" && !still && !reduced
      ? { transition: `transform ${RING_SPEED_UP_TRANSFORM.duration}s ${RING_SPEED_UP_TRANSFORM.curve}, opacity var(--time-press) var(--ease-settle)` }
      : {}),
  };
  const spiral = entrance && !reduced;

  return (
    <section data-testid={`setup-screen-${step}`} data-intro-step={step} className={`setup-screen ${rootClass}`} onPointerMove={calm ? () => setCalm(false) : undefined}>
      <div className="intro__picture" data-part="picture-xl">
        {(step === "1.2" || step === "1.3") && !still && !reduced && (
          <span
            key={step}
            aria-hidden="true"
            className="intro__fade motion-once"
            style={{ animation: animationValue(step === "1.3" ? BACKGROUND_FADE_TRANSFORM : BACKGROUND_FADE) }}
          />
        )}
        <span aria-hidden="true" className="intro__gloss" />
        <div className="intro__scene" aria-hidden="true">
          <div className="launch-burst" style={launching ? { animation: animationValue(LAUNCH_BURST, 0, "both") } : undefined}>
            <div className="intro__origin">
              <div className="bloom-turn" style={{ display: step === "1.3" ? undefined : "none", animationDuration: `${BLOOM_TURN.duration}s` }}>
                {step === "1.3" &&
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
                          animation: still || reduced ? undefined : animationValue(BLOOM_FAN_OUT, Number(((BLOOM_FAN_OUT.delay as number) + i * (BLOOM_FAN_OUT.stagger?.gap ?? 0)).toFixed(2))),
                          ["--bloom-color" as string]: b.color,
                        }}
                      />
                    </span>
                  ))}
              </div>
            </div>
            <div className="intro__origin">
              {step === "1.3" && (
                <>
                  <span className="intro__deck intro__deck--a" />
                  <span className="intro__deck intro__deck--b" />
                </>
              )}
            </div>

            {/* The ring: one element for all three screens. Only its angle, speed and look change. */}
            <div className="intro__origin">
              <div
                className="intro__ring-wrap"
                style={{ ...ringWrapStyle, ["--ring-speed" as string]: RING_SPEED[step] }}
              >
                <div
                  className={`${spiral ? "motion-once " : ""}`}
                  style={spiral ? { animation: animationValue(SPIRAL_OPEN, 0, "both").replace(`${SPIRAL_OPEN.duration}s`, "var(--time-welcome)") } : undefined}
                >
                  <div
                    className={`ring-turn${view.flip ? " is-flip" : ""}`}
                    style={{ ["--ring-angle" as string]: `${view.ringAngle}deg`, ["--ring-time" as string]: `${RING_TIME[step]}s` }}
                  >
                    {RING_CARDS.map((c, i) => (
                      <span
                        key={i}
                        className={`intro__ring-card${spiral ? " motion-once" : ""}`}
                        style={
                          step === "1.3"
                            ? {
                                // Rests in the middle, hidden. gather-into-deck flies it in from its ring place.
                                transform: c.rest,
                                opacity: 0,
                                ["--start-place" as string]: c.place,
                                animation:
                                  still || reduced
                                    ? undefined
                                    : animationValue(GATHER_INTO_DECK, Number(((GATHER_INTO_DECK.delay as number) + i * (GATHER_INTO_DECK.stagger?.gap ?? 0)).toFixed(3))),
                              }
                            : {
                                transform: c.place,
                                animation: spiral ? animationValue(CARD_DEAL, c.delay) : undefined,
                              }
                        }
                      >
                        <span className="card-float" style={{ ["--float-time" as string]: `${c.floatTime.toFixed(2)}s`, ["--card-color" as string]: c.color }}>
                          <CategoryIcon id={c.icon} size={44} />
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {step === "1.2" && (
              <div className="intro__origin">
                <div className={once("intro__big")} style={{ animation: still || reduced ? undefined : animationValue(CARD_LAND) }}>
                  <div
                    className="counter-turn intro__big-face"
                    style={{
                      ["--card-angle" as string]: `${view.cardAngle}deg`,
                      ["--card-angle-end" as string]: `${view.cardAngle}deg`,
                      animationDuration: `${COUNTER_TURN.duration}s`,
                    }}
                  >
                    <CategoryIcon id="music" size={92} strokeWidth={1.8} />
                  </div>
                </div>
                <span
                  className={once("intro__stamp")}
                  style={{ animation: still || reduced ? undefined : animationValue(SHAPE_POP_IN) }}
                >
                  <CheckIcon size={40} strokeWidth={3} />
                </span>
              </div>
            )}

            {step === "1.3" && !still && !reduced && (
              <div className="intro__origin">
                {/* The big card from 1.2 and its check join the gathering cards, instead of vanishing. */}
                <div
                  className="intro__join motion-once"
                  data-testid="intro-big-join"
                  style={{ animation: animationValue({ ...GATHER_INTO_DECK, name: "intro-big-join" }, GATHER_INTO_DECK.delay as number, "both") }}
                >
                  <div className="intro__big">
                    <div className="intro__big-face" style={{ transform: `rotate(${view.cardAngle}deg)` }}>
                      <CategoryIcon id="music" size={92} strokeWidth={1.8} />
                    </div>
                  </div>
                  <span className="intro__stamp">
                    <CheckIcon size={40} strokeWidth={3} />
                  </span>
                </div>
              </div>
            )}
            {step === "1.3" && (
              <div className="intro__origin">
                <div
                  className={`intro__badge launch-badge ${once()}`}
                  style={{ animation: still || reduced ? undefined : animationValue(BADGE_SPIN_IN) }}
                >
                  <div className="badge-turn" style={still || reduced ? { animation: "none" } : { animationDuration: `${BADGE_TURN.duration}s` }}>
                    <WhiteBadgeShape />
                  </div>
                  <svg
                    viewBox="0 0 200 200"
                    width="200"
                    height="200"
                    style={{ position: "absolute", inset: 0 }}
                    aria-hidden="true"
                  >
                    <path
                      className="intro__glint badge-glint"
                      d={BADGE_PATH}
                      pathLength={100}
                      style={still || reduced ? undefined : { animation: animationValue(BADGE_GLINT, BADGE_GLINT.delay as number, "both") }}
                    />
                    {!(still || reduced) &&
                      SPARKLES.map((sp, i) => (
                        <g key={i} transform={`translate(${sp.x} ${sp.y})`}>
                          <path
                            d={`M0 ${-sp.r}Q0 0 ${sp.r} 0Q0 0 0 ${sp.r}Q0 0 ${-sp.r} 0Q0 0 0 ${-sp.r}Z`}
                            fill="var(--surface)"
                            style={{
                              transformBox: "fill-box",
                              transformOrigin: "center",
                              animation: animationValue(BADGE_SPARKLE, (BADGE_SPARKLE.delay as readonly number[])[i]),
                            }}
                          />
                        </g>
                      ))}
                    <g transform="translate(50 52)">
                      <path
                        className="intro__heart"
                        style={
                          still || reduced
                            ? { animation: "none" }
                            : { transformBox: "fill-box", transformOrigin: "center", animation: animationValue(HEART_BEAT) }
                        }
                        d="M50 84 19 53a20 20 0 0 1 0-29 20.5 20.5 0 0 1 29 0l2 2 2-2a20.5 20.5 0 0 1 29 0 20 20 0 0 1 0 29z"
                        fill="var(--ink)"
                        stroke="var(--ink)"
                        strokeWidth={7}
                        strokeLinejoin="round"
                      />
                    </g>
                  </svg>
                </div>
                <div className="intro__grow" style={launching ? { animation: animationValue(LAUNCH_GROW, 0, "both") } : undefined}>
                  <BadgeShape />
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="intro__menu">
          <MenuRow
            overPicture
            tone="default"
            left={
              copy.backLabel ? (
                <IconButton label={copy.backLabel} onClick={onBack}>
                  <BackIcon />
                </IconButton>
              ) : null
            }
            right={
              <>
                {!reduced && (
                  <PauseButton paused={paused} onToggle={onTogglePause} />
                )}
                <QuietPill onClick={onSkip}>Skip</QuietPill>
              </>
            }
          />
        </div>
      </div>
      <div className="intro__live" role="status" aria-live="polite" data-testid="intro-live-region">
        {announcement}
      </div>
      <div className="intro__body">
        <h1 ref={headingRef} className="intro__heading" tabIndex={-1}>
          {copy.heading}
        </h1>
        <div className="intro__actions">
          <PrimaryButton onClick={onPrimary} loading={launching}>
            {copy.button}
          </PrimaryButton>
        </div>
      </div>
    </section>
  );
}

/** The registry uses this for screens 1.1 to 1.3, so React keeps one scene mounted across them. */
export function IntroScreen(props: SetupScreenProps) {
  return <IntroScene {...props} />;
}
