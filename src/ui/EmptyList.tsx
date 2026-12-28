import { CheckIcon, CrossIcon } from "./icons";
import "../styles/purchase-list.css";
/** One short line on what will show up here, beside the two rating icons. */
export function EmptyList({ children }: { children: string }) {
  return (
    <div className="empty-list">
      <span className="empty-list__marks" aria-hidden="true">
        <span className="rating-mark rating-mark--worth-it rating-mark--large">
          <CheckIcon size={19} strokeWidth={3} />
        </span>
        <span className="rating-mark rating-mark--not-worth-it rating-mark--large rating-mark--overlap">
          <CrossIcon size={19} strokeWidth={3} />
        </span>
      </span>
      <p className="empty-list__text">{children}</p>
    </div>
  );
}
