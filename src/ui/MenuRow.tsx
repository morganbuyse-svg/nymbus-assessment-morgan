import type { ReactNode } from "react";
import "../styles/ui.css";
import "../styles/menu-row-variants.css";

interface MenuRowProps {
  /** Usually a Back button. Leave empty to keep the space. */
  left?: ReactNode;
  /** Close, skip, pause or manage. Leave empty to keep the space. */
  right?: ReactNode;
  /** Set on picture screens, where the row sits over the picture. */
  overPicture?: boolean;
  /** `bright` is for a picture with a bright color behind the buttons (3.8 and 5.4 only). */
  tone?: "default" | "bright";
  /** Between the slots: the progress bar, with its words. */
  children?: ReactNode;
}

/**
 * The 56px row at the top of every screen. It keeps its space when both slots are empty.
 * With a progress bar and no right control, the bar takes the right slot's space (screens 2.1 and 2.2).
 */
export function MenuRow({ left, right, overPicture, tone = "default", children }: MenuRowProps) {
  // With a progress bar and nothing on the right, the bar and its words run to the edge, as on 2.1 and 2.2.
  const toEdge = Boolean(children) && (right === undefined || right === null);
  return (
    <div className={
        (overPicture ? "menu-row menu-row--over-picture" : "menu-row") + (tone === "bright" ? " menu-row--bright" : "")
      } data-part="menu-row">
      <div className="menu-row__slot">{left}</div>
      {children ? (
        <div className={toEdge ? "menu-row__center menu-row__center--to-edge" : "menu-row__center"}>{children}</div>
      ) : null}
      {toEdge ? null : <div className="menu-row__slot menu-row__slot--right">{right}</div>}
    </div>
  );
}
