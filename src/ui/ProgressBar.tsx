import "../styles/ui.css";
import "../styles/menu-row-variants.css";
interface ProgressBarProps {
  /** A number of steps, or "continuous" when there is no set number of steps. */
  steps: number | "continuous";
  /** Steps: the current step, counting from 1. Continuous: the percent done, 0 to 100. */
  current: number;
  /** Continuous: the spoken text, such as "12 reviewed". Steps: not used. */
  label?: string;
  /** Words shown beside the steps, such as "1 of 5". */
  words?: string;
  /** Steps: the spoken text. Defaults to "Step N of M". */
  ariaLabel?: string;
  /** Steps: how full the current step is, 0 to 1. Defaults to 1, so setup screens do not change. */
  currentFill?: number;
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
/** Progress for the menu row. It never throws on a bad `current`; it clamps. */
export function ProgressBar({ steps, current, label, words, ariaLabel, currentFill = 1 }: ProgressBarProps) {
  if (steps === "continuous") {
    // The bar fills to the exact percent. Only the spoken number is rounded.
    const exact = clamp(current, 0, 100);
    const now = Math.round(exact);
    return (
      <div
        className="progress-bar"
        data-part="progress-bar"
        role="progressbar"
        aria-label="Progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={now}
        aria-valuetext={label ?? `${now} percent`}
      >
        <div className="progress-bar__track">
          <div className="progress-bar__fill" style={{ transform: `scaleX(${exact / 100})` }} />
        </div>
      </div>
    );
  }
  const total = Math.max(1, Math.floor(steps));
  const step = Math.floor(clamp(current, 1, total));
  const partial = clamp(currentFill, 0, 1);
  return (
    <div className="progress-bar progress-bar--steps" data-part="progress-bar" role="img" aria-label={ariaLabel ?? `Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, i) => {
        const fill = i < step - 1 ? 1 : i === step - 1 ? partial : 0;
        return (
          <span key={i} className={fill === 1 ? "progress-bar__step progress-bar__step--done" : "progress-bar__step"}>
            <span className="progress-bar__step-fill" style={{ transform: `scaleX(${fill})` }} />
          </span>
        );
      })}
      {words ? <span className="progress-bar__words" aria-hidden="true">{words}</span> : null}
    </div>
  );
}
