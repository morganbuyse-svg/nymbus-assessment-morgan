import type { CSSProperties } from "react";
import "../../../design-reference/motion.css";
import "../../styles/components.css";
import "../../styles/import-screens.css";
import { CategoryShape } from "../../ui/CategoryShape";
import { CheckIcon } from "../../ui/icons";
import { MenuRow } from "../../ui/MenuRow";
import { useReducedMotion } from "../../ui/useReducedMotion";
import type { ImportState } from "../../setup/importMachine";
import { PauseButton } from "../../ui/Buttons";
import type { SetupScreenProps } from "./types";

type StepStatus = "done" | "active" | "waiting";
const STATUS_WORDS: Record<StepStatus, string> = { done: "Done", active: "In progress", waiting: "Waiting" };

/** Where each of the three steps stands, from the import state. */
export function importSteps(state: ImportState): { label: string; status: StepStatus }[] {
  let collecting: StepStatus = "waiting";
  let sorting: StepStatus = "waiting";
  if (state.tag === "done") {
    collecting = "done";
    sorting = "done";
  } else if (state.tag === "importing") {
    // Purchases already arrived, so only the sample hold is left: the sorting step is the one showing.
    if (state.ready !== undefined) {
      collecting = "done";
      sorting = "active";
    } else {
      collecting = "active";
    }
  }
  return [
    { label: "Connected", status: "done" },
    { label: collecting === "done" ? "Collected" : "Collecting", status: collecting },
    { label: "Sorting", status: sorting },
  ];
}

const STICKERS = [
  { category: "dining", left: 8, top: 114, x: 133, y: 202, tilt: -10 },
  { category: "shopping", left: 276, top: 106, x: -135, y: 210, tilt: 9 },
  { category: "coffee", left: 4, top: 264, x: 137, y: 52, tilt: 7 },
  { category: "rides", left: 280, top: 268, x: -139, y: 48, tilt: -8 },
  { category: "going-out", left: 38, top: 430, x: 103, y: -114, tilt: -6 },
  { category: "subscriptions", left: 250, top: 426, x: -109, y: -110, tilt: 10 },
] as const;
const RAYS = [-64, -38, 38, 64];
const LOOP = "6.4s var(--ease-settle) infinite";

function StepIcon({ status }: { status: StepStatus }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width="38" height="38" style={{ display: "block", overflow: "visible" }}>
      {status === "waiting" ? (
        <circle cx="24" cy="24" r="10" fill="none" stroke="var(--ink-muted)" strokeWidth="2.6" strokeDasharray="4 5" strokeLinecap="round" />
      ) : (
        <>
          <rect x="5" y="6" width="17" height="17" rx="5" fill="var(--brand-sky)" stroke="var(--ink)" strokeWidth="2.6" />
          <rect x="27" y="27" width="16" height="16" rx="8" fill="var(--worth-it)" stroke="var(--ink)" strokeWidth="2.6" />
        </>
      )}
    </svg>
  );
}

/** Screen 08: importing. Pause stops only the picture. The import itself carries on. */
export function Screen08({ record, updateRecord, importState }: SetupScreenProps) {
  const still = useReducedMotion();
  const paused = record.motionPaused && !still;
  const steps = importSteps(importState);
  const active = steps.find((s) => s.status === "active") ?? steps[steps.length - 1];
  const cls = (name: string) => (still ? undefined : name);
  const loop = (name: string) => (still ? undefined : `${name} ${LOOP}`);
  return (
    <section
      data-testid="setup-screen-08"
      className={`setup-screen import-screen import-screen--importing${paused ? " is-paused" : ""}`}
    >
      <span className="import-screen__sheen" aria-hidden="true" />
      <div className="import-screen__stage" aria-hidden="true" data-testid="importing-picture">
        {RAYS.map((deg) => (
          <span
            key={deg}
            className={cls("lock-loop")}
            style={{
              position: "absolute", left: 190, top: 76, width: 10, height: 34, borderRadius: 5,
              background: "var(--category-dining)", transformOrigin: "5px 214px",
              transform: `rotate(${deg}deg)`, opacity: 0,
              "--spark-angle": `${deg}deg`, animation: loop("lock-ray"),
            } as CSSProperties}
          />
        ))}
        <span className={`lock-shackle ${still ? "" : "lock-loop"}`} style={{ animation: loop("lock-shackle") }}>
          <svg viewBox="0 0 200 204" width="200" height="204" style={{ display: "block", overflow: "visible" }}>
            <path d="M19 220V100a81 81 0 0 1 162 0V170" fill="none" stroke="var(--ink)" strokeWidth="38" />
          </svg>
        </span>
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <span
            key={n}
            className={`lock-card ${still ? "" : "lock-loop"}`}
            style={{ animation: still ? undefined : `lock-card-drop-${n} 6.4s linear infinite`, display: still ? "none" : undefined }}
          >
            <i style={{ width: 40 }} />
            <i />
            <i style={{ width: "60%" }} />
          </span>
        ))}
        <span className={`lock-body ${still ? "" : "lock-loop"}`} style={{ animation: still ? undefined : "lock-squash 6.4s ease-out infinite" }}>
          <svg viewBox="0 0 40 56" width="71" height="100" style={{ display: "block" }}>
            <path d="M20 2a16 16 0 0 1 9 29l5 23H6l5-23A16 16 0 0 1 20 2z" fill="var(--ink)" />
          </svg>
        </span>
        {STICKERS.map((s, i) => (
          <span
            key={s.category}
            className={`lock-sticker ${still ? "" : "lock-loop"}`}
            style={{
              left: s.left, top: s.top,
              "--start-x": `${s.x}px`, "--start-y": `${s.y}px`, "--tilt": `${s.tilt}deg`,
              animation: loop(`lock-sticker-pop-${i + 1}`),
            } as CSSProperties}
          >
            <CategoryShape category={s.category} size={108} />
          </span>
        ))}
      </div>
      <MenuRow
        overPicture
        right={still ? undefined : <PauseButton paused={paused} onToggle={() => updateRecord((r) => ({ ...r, motionPaused: !r.motionPaused }))} />}
      />
      <div className="import-screen__body">
        <span className="import-screen__tag">Private and read-only</span>
        <h1 className="import-screen__heading">Categorizing your spending</h1>
        <ol className="import-steps" aria-label="Import progress">
          {steps.map((step) => (
            <li key={step.label} className={`import-step import-step--${step.status}`} data-status={step.status}>
              <span className="import-step__icon" aria-hidden="true">
                <StepIcon status={step.status} />
                {step.status === "done" && (
                  <span className="import-step__mark">
                    <CheckIcon size={16} />
                  </span>
                )}
              </span>
              <span>{step.label}</span>
              <span className="visually-hidden">{STATUS_WORDS[step.status]}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="visually-hidden" aria-live="polite" data-testid="importing-status">
        {active.label}: {STATUS_WORDS[active.status]}
      </div>
    </section>
  );
}
