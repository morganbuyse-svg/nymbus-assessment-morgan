import { SecondaryButton } from "./Buttons";
import "../styles/fresh-login-card.css";
interface FreshLoginCardProps {
  /** Runs when the person taps "Log in with Plaid". */
  onLogin: () => void;
  title?: string;
  text?: string;
  buttonLabel?: string;
}
/** The amber card shown when the bank needs a fresh login. Plain words, no scolding. */
export function FreshLoginCard({
  onLogin,
  title = "Your bank needs a fresh login",
  text = "New purchases are paused. Your ratings are safe.",
  buttonLabel = "Log in with Plaid",
}: FreshLoginCardProps) {
  return (
    <div role="status" className="fresh-login-card">
      <span aria-hidden="true" className="fresh-login-card__sheen" />
      <svg aria-hidden="true" viewBox="0 0 120 150" className="fresh-login-card__picture">
        <g transform="rotate(28 60 70)" fill="none" style={{ stroke: "var(--surface)" }}>
          <circle cx="60" cy="42" r="26" strokeWidth="17" />
          <path d="M60 72V146M60 112H82M60 136H78" strokeWidth="15" strokeLinecap="round" />
        </g>
      </svg>
      <div className="fresh-login-card__body">
        <div className="fresh-login-card__title">{title}</div>
        <div className="fresh-login-card__text">{text}</div>
        <SecondaryButton onColor onClick={onLogin}>{buttonLabel}</SecondaryButton>
      </div>
    </div>
  );
}
