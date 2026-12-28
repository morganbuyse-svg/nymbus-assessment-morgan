import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CrossIcon } from "./icons";
import { useReducedMotion } from "./useReducedMotion";
import "../styles/components.css";
import "../styles/sheet.css";

interface SheetProps {
  /** The heading. It also names the dialog. */
  title: string;
  /** Called on Escape, the close button, or the overlay. The parent unmounts the sheet. */
  onClose(): void;
  /** An optional picture above the heading. The close button then sits over the picture. */
  picture?: ReactNode;
  /** Optional test id for the dialog. */
  testId?: string;
  children?: ReactNode;
}

const FOCUSABLE = "button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

/**
 * A modal sheet. Focus moves in on open, stays inside, and returns to the opener on close.
 * The page behind is made inert and hidden from screen readers while the sheet is open.
 */
export function Sheet({ title, onClose, picture, testId, children }: SheetProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    // Keep the page behind out of reach of focus and screen readers.
    const hidden: { el: HTMLElement; ariaHidden: string | null; inert: boolean }[] = [];
    for (const el of Array.from(document.body.children)) {
      if (!(el instanceof HTMLElement) || el === overlayRef.current) continue;
      hidden.push({ el, ariaHidden: el.getAttribute("aria-hidden"), inert: el.inert });
      el.setAttribute("aria-hidden", "true");
      el.inert = true;
    }
    return () => {
      for (const { el, ariaHidden, inert } of hidden) {
        if (ariaHidden === null) el.removeAttribute("aria-hidden");
        else el.setAttribute("aria-hidden", ariaHidden);
        el.inert = inert;
      }
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const items = Array.from(sheetRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    const outside = !sheetRef.current?.contains(active);
    if (e.shiftKey && (active === first || outside)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || outside)) {
      e.preventDefault();
      first.focus();
    }
  };

  return createPortal(
    <div className={picture ? "sheet-overlay sheet-overlay--picture" : "sheet-overlay"} data-part="sheet-overlay" ref={overlayRef} onKeyDown={onKeyDown}>
      <div
        className={["sheet", reduced ? "sheet--static" : "", picture ? "sheet--picture" : ""].filter(Boolean).join(" ")}
        data-part="sheet"
        data-testid={testId}
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {picture ? (
          <>
            <div className="sheet__picture" data-part="sheet-picture">
              {picture}
              <div className="sheet__picture-menu">
                <button type="button" className="icon-button" aria-label="Close" ref={closeRef} onClick={onClose}>
                  <CrossIcon size={20} />
                </button>
              </div>
            </div>
            <div className="sheet__body">
              <h2 className="sheet__title sheet__title--large" id={titleId}>
                {title}
              </h2>
              {children}
            </div>
          </>
        ) : (
          <>
            <div className="sheet__head">
              <h2 className="sheet__title" id={titleId}>
                {title}
              </h2>
              <button type="button" className="icon-button" aria-label="Close" ref={closeRef} onClick={onClose}>
                <CrossIcon size={20} />
              </button>
            </div>
            {children}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
