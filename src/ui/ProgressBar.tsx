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
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(n) ? n : lo));
/** Progress for the menu row. It never throws on a bad `current`; it clamps. */
export function ProgressBar({ steps, current, label, words, ariaLabel }: ProgressBarProps) {
  if (steps === "continuous") {
    const now = Math.round(clamp(current, 0, 100));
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
          <div className="progress-bar__fill" style={{ transform: `scaleX(${now / 100})` }} />
        </div>
      </div>
    );
  }
  const total = Math.max(1, Math.floor(steps));
  const step = Math.floor(clamp(current, 1, total));
  return (
    <div className="progress-bar progress-bar--steps" data-part="progress-bar" role="img" aria-label={ariaLabel ?? `Step ${step} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={i < step ? "progress-bar__step progress-bar__step--done" : "progress-bar__step"} />
      ))}
      {words ? <span className="progress-bar__words" aria-hidden="true">{words}</span> : null}
    </div>
  );
}
