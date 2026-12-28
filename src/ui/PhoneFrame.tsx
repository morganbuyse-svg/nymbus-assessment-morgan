import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "../styles/phone-frame.css";
/** iPad mini upright and up: wide enough for the phone, and tall enough that a sideways phone does not count. */
export const PHONE_FRAME_QUERY = "(min-width: 700px) and (min-height: 600px)";
/** True when this page is itself inside a frame, so the phone is never drawn inside the phone. */
export function insideFrame(win: Window = window): boolean {
  try {
    return win.self !== win.top;
  } catch {
    // A cross-origin parent throws on access, which also means we are framed.
    return true;
  }
}
/** The class on the html element of the app copy that runs inside the phone. */
export const IN_PHONE_FRAME_CLASS = "in-phone-frame";
/** Marks the app copy that runs inside the phone frame, so its top row can sit lower. Does nothing on a phone or a normal page. */
export function markFramedCopy(win: Window = window): void {
  if (insideFrame(win)) win.document.documentElement.classList.add(IN_PHONE_FRAME_CLASS);
}
/** Whether to show the app inside the phone: a big window, and not already inside a frame. */
export function shouldShowPhoneFrame(win: Window = window): boolean {
  if (typeof win.matchMedia !== "function") return false;
  return win.matchMedia(PHONE_FRAME_QUERY).matches && !insideFrame(win);
}
/** Follows the window size, so the frame appears and goes away without a reload. */
export function useShowPhoneFrame(): boolean {
  const [show, setShow] = useState(() => shouldShowPhoneFrame());
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const list = window.matchMedia(PHONE_FRAME_QUERY);
    const onChange = () => setShow(shouldShowPhoneFrame());
    onChange();
    list.addEventListener?.("change", onChange);
    return () => list.removeEventListener?.("change", onChange);
  }, []);
  return show;
}
/**
 * The real app in a same-origin iframe, 390 x 844, inside a plain phone, centered on a flat neutral background.
 * The whole phone shrinks to fit a shorter window, so its bottom is never cut off.
 */
export function PhoneFrame() {
  const stage = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const fit = () => {
      const s = stage.current;
      const p = phone.current;
      if (!s || !p) return;
      const style = getComputedStyle(s);
      const room = s.clientHeight - (parseFloat(style.paddingTop) || 0) - (parseFloat(style.paddingBottom) || 0);
      const need = p.offsetHeight;
      setScale(need > 0 && room > 0 ? Math.min(1, room / need) : 1);
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  const src = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  return (
    <div className="phone-stage" ref={stage} data-testid="phone-stage">
      <div className="phone" ref={phone} data-testid="phone" style={{ transform: `scale(${scale})` }}>
        <iframe className="phone__screen" title="Worth It, shown as a phone" src={src} data-testid="phone-frame" />
      </div>
    </div>
  );
}
