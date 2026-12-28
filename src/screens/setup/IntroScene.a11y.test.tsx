import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { INTRO_COPY } from "./introCopy";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";

function mockReduced(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: on && q.includes("reduce"), media: q,
    addEventListener: () => {}, removeEventListener: () => {},
  }));
}
function Harness({ navigate }: { navigate: SetupScreenProps["navigate"] }) {
  const [record, setRecord] = useState<SetupRecord>(emptySetup());
  const Screen = SETUP_SCREENS["1.1"];
  const props = {
    record,
    updateRecord: (u: (r: SetupRecord) => SetupRecord) => setRecord((r) => u(r)),
    navigate,
  } as unknown as SetupScreenProps;
  return <Screen {...props} />;
}
let clock = 0;
/** Each call moves the clock past the lock window, so a step is never ignored. */
function tick() { clock += 10_000; vi.spyOn(Date, "now").mockReturnValue(clock); }
const FORWARD = ["Get started", "Show me how"];
function goTo(n: 1 | 2 | 3) {
  for (let i = 0; i < n - 1; i++) { tick(); fireEvent.click(screen.getByRole("button", { name: FORWARD[i] })); }
}
const ids = ["1.1", "1.2", "1.3"] as const;
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); clock = 0; });

describe.each([1, 2, 3] as const)("Intro screen 1.%i layout and accessibility", (n) => {
  const copy = INTRO_COPY[ids[n - 1]];

  it("uses the picture-xl part, and hides the scene drawings from screen readers", () => {
    mockReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    goTo(n);
    const picture = container.querySelector(".intro__picture")!;
    expect(picture).toHaveAttribute("data-part", "picture-xl");
    const scene = container.querySelector(".intro__scene")!;
    expect(scene).toHaveAttribute("aria-hidden", "true");
    // Everything a screen reader can reach in the picture is a control in the menu row.
    for (const el of picture.querySelectorAll("svg, img")) expect(el.closest("[aria-hidden='true']"), el.outerHTML.slice(0, 60)).not.toBeNull();
    for (const el of picture.querySelectorAll(".intro__fade, .intro__gloss")) expect(el).toHaveAttribute("aria-hidden", "true");
  });

  it("puts the heading below the picture, with no step tag and no progress bar", () => {
    mockReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    goTo(n);
    const picture = container.querySelector(".intro__picture")!;
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveTextContent(copy.heading);
    expect(picture.contains(heading)).toBe(false);
    expect(picture.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector("[role='progressbar'], progress, .progress-bar, .step-tag, [data-part='progress'], [data-part='step-tag']")).toBeNull();
    expect(container.textContent).not.toMatch(/\b\d\s*of\s*\d\b/i);
  });

  it("keeps the order menu row, heading, main button in the DOM", () => {
    mockReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    goTo(n);
    const row = container.querySelector('[data-part="menu-row"]')!;
    const heading = screen.getByRole("heading", { level: 1 });
    const main = screen.getByRole("button", { name: copy.button });
    const follows = (a: Node, b: Node) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect(follows(row, heading)).toBe(true);
    expect(follows(heading, main)).toBe(true);
  });

  it("gives every button a spoken label", () => {
    mockReduced(false);
    render(<Harness navigate={vi.fn()} />);
    goTo(n);
    const buttons = screen.getAllByRole("button");
    const expected = [copy.button, "Skip", "Pause background motion", ...(copy.backLabel ? [copy.backLabel] : [])];
    expect(buttons.map((b) => b.getAttribute("aria-label") ?? b.textContent?.trim()).sort()).toEqual(expected.sort());
    for (const b of buttons) expect(b).toHaveAccessibleName();
  });

  it("main button, Skip, pause and Back all work from the keyboard", async () => {
    mockReduced(false);
    const user = userEvent.setup();
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    goTo(n);
    // Every control is reachable by Tab and not removed from the tab order.
    for (const b of screen.getAllByRole("button")) expect(b).not.toHaveAttribute("tabindex", "-1");

    // Pause with Space, play with Enter.
    screen.getByRole("button", { name: "Pause background motion" }).focus();
    await user.keyboard(" ");
    expect(screen.getByRole("button", { name: "Play background motion" })).toHaveAttribute("aria-pressed", "true");
    screen.getByRole("button", { name: "Play background motion" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Pause background motion" })).toHaveAttribute("aria-pressed", "false");

    // Back with Enter goes to the previous screen.
    if (copy.backLabel) {
      tick();
      screen.getByRole("button", { name: copy.backLabel }).focus();
      await user.keyboard("{Enter}");
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(INTRO_COPY[ids[n - 2]].heading);
    }
  });

  it("Skip works from the keyboard", async () => {
    mockReduced(false);
    const user = userEvent.setup();
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    goTo(n);
    screen.getByRole("button", { name: "Skip" }).focus();
    await user.keyboard("{Enter}");
    expect(navigate).toHaveBeenCalledWith("2.1");
  });

  it("the main button works from the keyboard", async () => {
    mockReduced(true);
    const user = userEvent.setup();
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    goTo(n);
    tick();
    screen.getByRole("button", { name: copy.button }).focus();
    await user.keyboard(" ");
    if (n < 3) expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(INTRO_COPY[ids[n as 1 | 2]].heading);
    else expect(navigate).toHaveBeenCalledWith("2.1");
  });

  it("the heading can take focus, and arriving by a button moves focus to it", async () => {
    mockReduced(false);
    render(<Harness navigate={vi.fn()} />);
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading).toHaveAttribute("tabindex", "-1");
    if (n === 1) {
      // Screen 1.1 is the first screen of the app. Reach it by Back from 1.2 to see focus move.
      goTo(2);
      tick();
      fireEvent.click(screen.getByRole("button", { name: INTRO_COPY["1.2"].backLabel! }));
    } else {
      goTo(n);
    }
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(copy.heading);
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });
});

describe("Intro picture height", () => {
  it("intro.css gives .intro__picture the picture-xl height", () => {
    const css = readFileSync("src/screens/setup/intro.css", "utf8");
    const rule = css.match(/\.intro__picture\s*\{([^}]*)\}/)![1];
    expect(rule).toMatch(/height:\s*var\(--picture-xl\)/);
  });
});
