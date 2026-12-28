import type { ButtonHTMLAttributes, ReactNode } from "react";
import "../styles/components.css";
import "../styles/buttons.css";

type Native = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "style" | "children">;

interface LabelledProps extends Native {
  children: ReactNode;
}

interface LoadingProps extends LabelledProps {
  /** Shows `loadingLabel` instead of the children and sets aria-busy. */
  loading?: boolean;
  /** The label shown while loading, such as "Connecting". */
  loadingLabel?: string;
}

function busy({ loading, loadingLabel, children, ...rest }: LoadingProps) {
  return {
    rest: { ...rest, "aria-busy": loading ? true : undefined } as Native,
    label: loading && loadingLabel ? loadingLabel : children,
  };
}

/** Primary: one per screen, four words at most. */
export function PrimaryButton(props: LoadingProps) {
  const { rest, label } = busy(props);
  return <button type="button" {...rest} className="button-primary">{label}</button>;
}

/** Secondary: four words at most. Use `onColor` on a bright card. */
export function SecondaryButton(props: LoadingProps & { onColor?: boolean }) {
  const { onColor, ...p } = props;
  const { rest, label } = busy(p);
  return (
    <button type="button" {...rest} className={onColor ? "button-secondary button-secondary--on-color" : "button-secondary"}>
      {label}
    </button>
  );
}

/** Secondary on a bright card: outline and text are ink. */
export function SecondaryOnColorButton(props: LoadingProps) {
  return <SecondaryButton {...props} onColor />;
}

/** Tertiary: small underlined text action. */
export function TertiaryButton(props: LabelledProps) {
  const { children, ...rest } = props;
  return <button type="button" {...rest} className="button-tertiary">{children}</button>;
}

/** Icon: 44 x 44 with a 20px icon. The spoken label is required. */
export function IconButton({ label, children, ...rest }: Native & { label: string; children: ReactNode }) {
  return (
    <button type="button" {...rest} aria-label={label} className="icon-button">
      {children}
    </button>
  );
}

/** Pause and play: the Icon button for moving pictures. It stops looping motion only. */
export function PauseButton({ paused, onToggle }: { paused: boolean; onToggle(): void }) {
  return (
    <button
      type="button"
      className="icon-button pause-button"
      aria-label={paused ? "Play background motion" : "Pause background motion"}
      aria-pressed={paused}
      onClick={onToggle}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {paused ? <path d="M8 5l11 7-11 7z" /> : <path d="M9 5v14M15 5v14" />}
      </svg>
    </button>
  );
}
/** Quiet pill: Leave out, Done and Skip. An optional icon goes before the label. */
export function QuietPill({ icon, children, ...rest }: LabelledProps & { icon?: ReactNode }) {
  return (
    <button type="button" {...rest} className="quiet-pill">
      {icon}
      {children}
    </button>
  );
}

/** The one large secondary button: "Update my values". */
export function LargeSecondaryButton(props: LabelledProps) {
  const { children, ...rest } = props;
  return <button type="button" {...rest} className="button-large-secondary">{children}</button>;
}
