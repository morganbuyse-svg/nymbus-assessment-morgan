import { readFileSync } from "node:fs";
import { render, renderHook, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IN_PHONE_FRAME_CLASS, PHONE_FRAME_QUERY, PhoneFrame, markFramedCopy, shouldShowPhoneFrame, useShowPhoneFrame } from "./PhoneFrame";
/** A window of the given size, answering the frame's media query the way a browser would. */
function fakeWindow(width: number, height: number, framed = false) {
  const top = {};
  const win = {
    matchMedia: (q: string) => ({
      matches: q === PHONE_FRAME_QUERY && width >= 700 && height >= 600,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
    self: framed ? {} : top,
    top,
  };
  if (!framed) win.self = win.top = win;
  return win as unknown as Window;
}
const css = readFileSync("src/styles/phone-frame.css", "utf8");
afterEach(() => vi.unstubAllGlobals());
describe("when the phone frame shows", () => {
  it("shows on a desktop and on an iPad mini held upright", () => {
    expect(shouldShowPhoneFrame(fakeWindow(1440, 900))).toBe(true);
    expect(shouldShowPhoneFrame(fakeWindow(1280, 600))).toBe(true);
    expect(shouldShowPhoneFrame(fakeWindow(744, 1133))).toBe(true);
    expect(shouldShowPhoneFrame(fakeWindow(700, 600))).toBe(true);
  });
  it("does not show on phones, held upright or sideways", () => {
    expect(shouldShowPhoneFrame(fakeWindow(390, 844))).toBe(false);
    expect(shouldShowPhoneFrame(fakeWindow(430, 932))).toBe(false);
    expect(shouldShowPhoneFrame(fakeWindow(844, 390))).toBe(false);
    expect(shouldShowPhoneFrame(fakeWindow(932, 430))).toBe(false);
    expect(shouldShowPhoneFrame(fakeWindow(699, 900))).toBe(false);
    expect(shouldShowPhoneFrame(fakeWindow(900, 599))).toBe(false);
  });
  it("does not show inside itself, however big the window is", () => {
    expect(shouldShowPhoneFrame(fakeWindow(390, 844, true))).toBe(false);
    expect(shouldShowPhoneFrame(fakeWindow(1440, 900, true))).toBe(false);
  });
  it("does not show where the browser has no matchMedia", () => {
    expect(shouldShowPhoneFrame({ self: {}, top: {} } as unknown as Window)).toBe(false);
  });
  it("the hook follows the window, and shows nothing inside a frame", () => {
    const on = (matches: boolean) =>
      vi.stubGlobal("matchMedia", (q: string) => ({ matches: matches && q === PHONE_FRAME_QUERY, media: q, addEventListener: () => {}, removeEventListener: () => {} }));
    on(true);
    expect(renderHook(() => useShowPhoneFrame()).result.current).toBe(true);
    on(false);
    expect(renderHook(() => useShowPhoneFrame()).result.current).toBe(false);
  });
  it("uses the 700px by 600px query", () => {
    expect(PHONE_FRAME_QUERY).toBe("(min-width: 700px) and (min-height: 600px)");
  });
});
describe("the phone", () => {
  it("holds the real app in a same-origin iframe with a title for screen readers", () => {
    render(<PhoneFrame />);
    const frame = screen.getByTestId("phone-frame") as HTMLIFrameElement;
    expect(frame.tagName).toBe("IFRAME");
    expect(frame).toHaveAttribute("title", "Worth It, shown as a phone");
    const src = frame.getAttribute("src")!;
    expect(src.startsWith("/")).toBe(true);
    expect(src.startsWith("//")).toBe(false);
    expect(new URL(src, window.location.href).origin).toBe(window.location.origin);
  });
  it("is drawn 390 x 844 on a flat neutral background, with no logo or image", () => {
    const { container } = render(<PhoneFrame />);
    expect(css).toMatch(/\.phone__screen \{[^}]*width: 390px/);
    expect(css).toMatch(/\.phone__screen \{[^}]*height: var\(--picture-full\)/);
    expect(css).toMatch(/\.phone-stage \{[^}]*background: var\(--phone-backdrop\);/);
    expect(css).not.toMatch(/light-purple|gradient/);
    expect(readFileSync("design-reference/tokens.css", "utf8")).toMatch(/--phone-backdrop: #F4F6F3;/);
    expect(css).toMatch(/\.phone-stage \{[^}]*align-items: center;[^}]*justify-content: center/);
    expect(container.querySelector("img, svg")).toBeNull();
  });
  it("scales the whole phone down to fit a short window, and never up", () => {
    const stage = () => screen.getByTestId("phone-stage");
    const phone = () => screen.getByTestId("phone");
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(634);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(868);
    render(<PhoneFrame />);
    void stage;
    expect(phone().style.transform).toBe(`scale(${634 / 868})`);
    vi.restoreAllMocks();
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(1200);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(868);
    render(<PhoneFrame />);
    expect(screen.getAllByTestId("phone")[1].style.transform).toBe("scale(1)");
    vi.restoreAllMocks();
  });
});
describe("the top row inside the phone", () => {
  afterEach(() => document.documentElement.classList.remove(IN_PHONE_FRAME_CLASS));
  const docFor = (framed: boolean) => {
    const win = fakeWindow(390, 844, framed) as unknown as { document: Document };
    win.document = document;
    return win as unknown as Window;
  };
  it("marks the html element only of the copy that runs inside the frame", () => {
    markFramedCopy(docFor(false));
    expect(document.documentElement).not.toHaveClass(IN_PHONE_FRAME_CLASS);
    markFramedCopy(docFor(true));
    expect(document.documentElement).toHaveClass(IN_PHONE_FRAME_CLASS);
  });
  it("makes the three top rows 68px tall with 12px above them, only under that class", () => {
    const rule = css.match(/\.in-phone-frame \.menu-row,\s*\.in-phone-frame \.load-state__menu-row,\s*\.in-phone-frame \.details-top__menu \{[^}]*\}/)?.[0] ?? "";
    expect(rule).toMatch(/height: 68px/);
    expect(rule).toMatch(/padding-top: var\(--space-12\)/);
    expect(rule).toMatch(/box-sizing: border-box/);
    // The plain rules stay 56px, so phones keep the spacing they have.
    expect(readFileSync("src/styles/ui.css", "utf8")).toMatch(/\.menu-row \{[^}]*height: 56px/);
    expect(readFileSync("src/styles/components.css", "utf8")).toMatch(/\.load-state__menu-row \{[^}]*height: 56px/);
    expect(readFileSync("src/styles/purchase-list.css", "utf8")).toMatch(/\.details-top__menu \{[^}]*height: 56px/);
  });
});
