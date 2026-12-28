import "./reviewCardView.css";
import { CheckIcon, CrossIcon, LeaveOutIcon } from "./icons";

export type SwipeLabelKind = "worth-it" | "not-worth-it" | "leave-out";

interface SwipeLabelProps {
  kind: SwipeLabelKind;
  /** 0 to 1. The label fades in as the card moves. Default 1. */
  opacity?: number;
  /** Placed on the card (default), or in the normal flow, as on the reference page's label sample. */
  placement?: "card" | "static";
}

const WORDS: Record<SwipeLabelKind, string> = {
  "worth-it": "Worth it",
  "not-worth-it": "Not worth it",
  "leave-out": "Leave out",
};

const ICONS = { "worth-it": CheckIcon, "not-worth-it": CrossIcon, "leave-out": LeaveOutIcon } as const;

/** The pill that shows on a review card while it moves. Decorative: the rating is announced elsewhere. */
export function SwipeLabel({ kind, opacity = 1, placement = "card" }: SwipeLabelProps) {
  const Icon = ICONS[kind];
  const cls = ["swipe-label", `swipe-label--${kind}`, placement === "static" ? "swipe-label--static" : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <span className={cls} aria-hidden="true" style={{ opacity }}>
      <Icon size={24} strokeWidth={3} />
      {WORDS[kind]}
    </span>
  );
}
