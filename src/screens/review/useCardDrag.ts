import { useCallback, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { classifyDrag } from "../../domain/drag";
import type { Rating } from "../../domain/types";

/** Pointer movement under this many px is a tap, not a drag. */
export const DRAG_START = 6;
/** Distance down over which the card turns fully grey. */
export const GREY_DISTANCE = 70;
/** Distance sideways at which a rating label is fully shown. */
export const LABEL_DISTANCE = 80;

export interface DragPosition {
  dx: number;
  dy: number;
  active: boolean;
}

const REST: DragPosition = { dx: 0, dy: 0, active: false };

export const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export interface CardDragHandlers {
  onPointerDown(e: ReactPointerEvent<HTMLElement>): void;
  onPointerMove(e: ReactPointerEvent<HTMLElement>): void;
  onPointerUp(e: ReactPointerEvent<HTMLElement>): void;
  onPointerCancel(e: ReactPointerEvent<HTMLElement>): void;
}

/**
 * The pointer logic for the current card: start, move, release, and spring back.
 * `onRate` gets the rating and where the card was let go. A short drag springs back (no call).
 * The position lives here, not in the card, so the rating tiles can follow the same drag.
 */
export function useCardDrag(onRate: (rating: Rating, from: { dx: number; dy: number }) => void) {
  const [drag, setDrag] = useState<DragPosition>(REST);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);
  const active = useRef(false);
  const rateRef = useRef(onRate);
  rateRef.current = onRate;

  const reset = useCallback(() => {
    start.current = null;
    active.current = false;
    setDrag(REST);
  }, []);

  const handlers: CardDragHandlers = {
    onPointerDown(e) {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    },
    onPointerMove(e) {
      const from = start.current;
      if (!from || from.id !== e.pointerId) return;
      const mx = e.clientX - from.x;
      const my = e.clientY - from.y;
      if (!active.current) {
        if (Math.hypot(mx, my) < DRAG_START) return;
        active.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }
      setDrag({ dx: mx, dy: my, active: true });
    },
    onPointerUp(e) {
      finish(e, false);
    },
    onPointerCancel(e) {
      finish(e, true);
    },
  };

  function finish(e: ReactPointerEvent<HTMLElement>, cancelled: boolean) {
    const from = start.current;
    if (!from || from.id !== e.pointerId) return;
    start.current = null;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!active.current) return;
    active.current = false;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    const rating = cancelled ? null : classifyDrag(dx, dy);
    setDrag(REST);
    if (rating) rateRef.current(rating, { dx, dy });
  }

  return { drag, handlers, reset };
}
