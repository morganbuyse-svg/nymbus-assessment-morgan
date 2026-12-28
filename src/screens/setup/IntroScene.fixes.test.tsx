import { readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";
function mockMotion(reduced = false) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: reduced && q.includes("reduce"), media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
}
function Harness() {
  const [record, setRecord] = useState<SetupRecord>(emptySetup());
  const Screen = SETUP_SCREENS["1.1"];
  const props = { record, updateRecord: (u: (r: SetupRecord) => SetupRecord) => setRecord(u), navigate: vi.fn() } as unknown as SetupScreenProps;
  return <Screen {...props} />;
}
let clock = 0;
const advance = (ms: number) => { clock += ms; vi.spyOn(Date, "now").mockReturnValue(clock); };
const click = (name: string, wait = 1000) => { advance(wait); fireEvent.click(screen.getByRole("button", { name })); };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("1.2: the big card opens upright", () => {
  it("starts at its normal tilt, however long the person stayed on 1.1", () => {
    mockMotion();
    const { container } = render(<Harness />);
    click("Get started", 100_000);
    const face = container.querySelector<HTMLElement>(".intro__big-face")!;
    expect(face.style.getPropertyValue("--card-angle")).toBe("-6deg");
    expect(face.style.getPropertyValue("--card-angle-end")).toBe("-6deg");
  });
  it("starts upright again when 1.2 is opened a second time", () => {
    mockMotion();
    const { container } = render(<Harness />);
    click("Get started");
    click("Show me how", 50_000);
    click("Back to intro", 50_000);
    expect(container.querySelector<HTMLElement>(".intro__big-face")!.style.getPropertyValue("--card-angle")).toBe("-6deg");
  });
});
describe("1.2 to 1.3: the cards are solid and the big card joins them", () => {
  it("makes the ring solid at once, and keeps the carry for the angle only", () => {
    mockMotion();
    const { container } = render(<Harness />);
    click("Get started");
    const wrap = container.querySelector<HTMLElement>(".intro__ring-wrap")!;
    expect(wrap.style.opacity).toBe("0.42");
    click("Show me how");
    expect(wrap.style.opacity).toBe("1");
    expect(wrap.style.transition).toMatch(/^transform 1\.6s /);
    expect(wrap.style.transition).toMatch(/opacity var\(--time-press\)/);
    expect(wrap.style.transition).not.toMatch(/opacity 1\.6s/);
  });
  it("shrinks the big card and its check into the deck instead of dropping them", () => {
    mockMotion();
    const { container } = render(<Harness />);
    click("Get started");
    expect(screen.queryByTestId("intro-big-join")).toBeNull();
    click("Show me how");
    const join = screen.getByTestId("intro-big-join");
    expect(join.style.animation).toMatch(/^intro-big-join 0\.7s cubic-bezier\(0\.55, 0, 0\.75, 0\.4\) 0\.15s both/);
    expect(join.querySelector(".intro__big-face svg")).not.toBeNull();
    expect(join.querySelector(".intro__stamp")).not.toBeNull();
    expect(container.querySelectorAll(".intro__big")).toHaveLength(1);
    // Solid the whole way: the keyframes shrink it and never touch its opacity.
    const frames = readFileSync("src/screens/setup/intro.css", "utf8").match(/@keyframes intro-big-join \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(frames).toMatch(/scale\(0\.625\)/);
    expect(frames).not.toMatch(/opacity/);
    expect(join.style.animation).not.toMatch(/opacity/);
  });
  it("leaves it out under reduced motion, which shows the finished picture", () => {
    mockMotion(true);
    render(<Harness />);
    click("Get started");
    click("Show me how");
    expect(screen.queryByTestId("intro-big-join")).toBeNull();
  });
});
describe("1.3: the badge that fills the screen", () => {
  it("is white, drawn with a solid color and no gradient token", () => {
    mockMotion();
    const { container } = render(<Harness />);
    click("Get started");
    click("Show me how");
    const paths = container.querySelectorAll<SVGPathElement>(".intro__grow path");
    expect(paths).toHaveLength(1);
    expect(paths[0].getAttribute("fill")).toBe("var(--surface)");
  });
});
