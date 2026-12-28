import { useState, type CSSProperties } from "react";
import "../../../design-reference/motion.css";
import "../../styles/components.css";
import "./review-intro.css";
import { importStepNumber, IMPORT_STEP_WORDS, introCopy } from "../../setup/reviewIntro";
import { CategoryBadge } from "../../ui/CategoryBadge";
import { MenuRow } from "../../ui/MenuRow";
import { PauseButton, PrimaryButton } from "../../ui/Buttons";
import { useReducedMotion } from "../../ui/useReducedMotion";
import { WhiteBadge } from "../../ui/WhiteBadge";
import type { SetupScreenProps } from "../setup/types";

/** The six shapes that circle the badge: where each sits on the circle, and the turn that keeps it upright. */
const SHAPES = [
  { category: "dining", angle: -30 },
  { category: "shopping", angle: 30 },
  { category: "rides", angle: 90 },
  { category: "coffee", angle: 150 },
  { category: "going-out", angle: 210 },
  { category: "subscriptions", angle: 270 },
] as const;
/** Where each purchase card starts its drop, and when. */
const CARDS = [
  { x: -120, turn: -24, delay: 0 },
  { x: 130, turn: 22, delay: 0.9 },
  { x: -20, turn: -10, delay: 1.8 },
] as const;
const SPARKLES = [
  { left: 262, top: 184, size: 44, delay: 1.25 },
  { left: 82, top: 432, size: 34, delay: 1.4 },
  { left: 300, top: 220, size: 22, delay: 1.5 },
] as const;
const SPARKLE_PATH = "M0-18C2-5 5-2 18 0 5 2 2 5 0 18-2 5-5 2-18 0-5-2-2-5 0-18z";

/**
 * 4.1 (Categorizing) and 4.2 (Ready to start) as one screen. Both ids render this one component, so the
 * badge stays mounted when 4.1 turns into 4.2. The phase comes from the setup record and the import state.
 */
export function ReviewIntro({ record, updateRecord, importState, startFirstReview, firstReviewSize }: SetupScreenProps) {
  const still = useReducedMotion();
  const paused = record.motionPaused && !still;
  const ready = record.importDone || importState.tag === "done";
  // Opened straight on 4.2 (a reload): the shapes were already out, so they come in at once.
  const [openedReady] = useState(ready);
  const count = record.lastWeekCount ?? 0;
  const copy = introCopy(count, firstReviewSize ?? Math.min(5, count));
  const step = importStepNumber(importState);
  const once = (value: string): CSSProperties => (still ? {} : { animation: value });
  return (
    <section
      data-testid={`setup-screen-${ready ? "4.2" : "4.1"}`}
      data-phase={ready ? "4.2" : "4.1"}
      className={`setup-screen review-intro${paused ? " is-paused" : ""}`}
      style={still ? undefined : ({ "--review-intro-turn": "badge-turn 60s 1.15s linear infinite" } as CSSProperties)}
    >
      <MenuRow
        overPicture
        right={still ? undefined : <PauseButton paused={paused} onToggle={() => updateRecord((r) => ({ ...r, motionPaused: !r.motionPaused }))} />}
      />
      <span className="review-intro__gloss" aria-hidden="true" />
      <div className="review-intro__stage" data-testid="review-intro-picture">
        <div className="review-intro__origin" aria-hidden="true">
          <div className="sort-orbit">
            {SHAPES.map((s, i) => (
              <span
                key={s.category}
                className={`sort-shape${still ? "" : " motion-once"}`}
                style={
                  {
                    "--shape-angle": `${s.angle}deg`,
                    "--shape-turn": `${-s.angle}deg`,
                    animationDelay: still ? undefined : `${openedReady ? 0.1 + i * 0.07 : 0.7 + i * 0.4}s`,
                  } as CSSProperties
                }
              >
                <span className="sort-orbit-upright">
                  <span className="review-intro__shape">
                    <CategoryBadge category={s.category} size={92} iconScale={2} iconStroke={2} />
                  </span>
                </span>
              </span>
            ))}
          </div>
          <div className="review-intro__badge">
            <div
              className={`review-intro__badge-spin${still ? "" : " motion-once"}`}
              style={once("badge-spin-in 0.8s var(--ease-settle) both")}
            >
              <WhiteBadge count="" />
            </div>
          </div>
          {!ready && !still
            ? CARDS.map((c) => (
                <span
                  key={c.delay}
                  className="sort-card"
                  style={{ "--card-start-x": `${c.x}px`, "--card-start-turn": `${c.turn}deg`, animationDelay: `${c.delay}s` } as CSSProperties}
                >
                  <i className="review-intro__card-dot" />
                  <i className="review-intro__card-fill" />
                  <i className="review-intro__card-bar" />
                  <i className="review-intro__card-bar review-intro__card-bar--short" />
                </span>
              ))
            : null}
          {!(ready && still) ? (
            <div
              className={`sort-lock review-intro__lock${ready ? " is-sorted" : ""}`}
              data-testid="review-intro-lock"
            >
              <svg viewBox="0 0 104 124" width="104" height="124">
                <path
                  className="sort-lock-shackle"
                  d="M27 62V38a25 25 0 0 1 50 0V62"
                  fill="none"
                  stroke="var(--ink)"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <rect x="6" y="52" width="92" height="70" rx="22" fill="var(--ink)" />
                <path d="M52 80v14" stroke="var(--surface)" strokeWidth="13" strokeLinecap="round" />
              </svg>
            </div>
          ) : null}
        </div>
        {ready ? (
          <>
            <div
              className={`review-intro__count${still ? "" : " motion-once"}`}
              role="heading"
              aria-level={1}
              aria-label={copy.heading}
              style={once("count-land 0.55s cubic-bezier(0.3, 1.5, 0.5, 1) 0.85s both")}
            >
              <span className="review-intro__number">{copy.badgeCount}</span>{" "}
              <span className="review-intro__words">{copy.badgeWords}</span>
            </div>
            {still
              ? null
              : SPARKLES.map((s) => (
                  <svg
                    key={s.left}
                    className="review-intro__sparkle motion-once"
                    aria-hidden="true"
                    viewBox="-20 -20 40 40"
                    style={{ left: s.left, top: s.top, width: s.size, height: s.size, animation: `badge-sparkle 0.8s ease-out ${s.delay}s both` }}
                  >
                    <path d={SPARKLE_PATH} fill="var(--surface)" />
                  </svg>
                ))}
          </>
        ) : null}
      </div>
      <div className="review-intro__body">
        {ready ? (
          <>
            <p className={`review-intro__heading${still ? "" : " motion-once"}`} style={once("rise-in 0.4s ease-out 0.95s both")}>
              {copy.question}
            </p>
            <p className={`review-intro__line${still ? "" : " motion-once"}`} style={once("rise-in 0.4s ease-out 1s both")}>
              {copy.line}
            </p>
            <div className={`review-intro__action${still ? "" : " motion-once"}`} style={once("rise-in 0.4s ease-out 1.05s both")}>
              <PrimaryButton onClick={startFirstReview}>{copy.button}</PrimaryButton>
            </div>
          </>
        ) : (
          <>
            <h1 className="review-intro__heading">Categorizing your spending</h1>
            <div
              className="review-intro__progress"
              role="progressbar"
              aria-label="Import"
              aria-valuemin={0}
              aria-valuemax={3}
              aria-valuenow={step}
              aria-valuetext={IMPORT_STEP_WORDS[step - 1]}
            />
          </>
        )}
      </div>
      <div className="review-intro__live" aria-live="polite" data-testid="review-intro-live">
        {ready ? copy.heading : ""}
      </div>
    </section>
  );
}
