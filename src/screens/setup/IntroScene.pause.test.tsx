import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptySetup, serializeSetup, type SetupRecord } from "../../setup/record";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";

function mockReduced(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: on && q.includes("reduce"), media: q,
    addEventListener: () => {}, removeEventListener: () => {},
  }));
}
let last: SetupRecord = emptySetup();
function Harness({ navigate }: { navigate: SetupScreenProps["navigate"] }) {
  const [record, setRecord] = useState<SetupRecord>(emptySetup());
  const Screen = SETUP_SCREENS["1.1"];
  const props = {
    record,
    updateRecord: (u: (r: SetupRecord) => SetupRecord) => setRecord((r) => (last = u(r))),
    navigate,
  } as unknown as SetupScreenProps;
  return <Screen {...props} />;
}
/** Steps through the three screens, past the lock window each time. */
function goTo(n: 1 | 2 | 3) {
  const buttons = ["Get started", "Show me how"];
  for (let i = 0; i < n - 1; i++) {
    vi.spyOn(Date, "now").mockReturnValue(10_000 * (i + 1));
    fireEvent.click(screen.getByRole("button", { name: buttons[i] }));
  }
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); last = emptySetup(); });

describe("Intro pause and Skip", () => {
  it.each([1, 2, 3] as const)("screen 1.%i shows Skip and an unpressed pause button", (n) => {
    mockReduced(false);
    render(<Harness navigate={vi.fn()} />);
    goTo(n);
    expect(screen.getByRole("button", { name: "Skip" })).toBeInTheDocument();
    const pause = screen.getByRole("button", { name: "Pause background motion" });
    expect(pause).toHaveAttribute("aria-pressed", "false");
  });

  it.each([1, 2, 3] as const)("screen 1.%i: Skip goes to 2.1 and stores only introDone", (n) => {
    mockReduced(false);
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    goTo(n);
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("2.1");
    expect(last).toEqual({ ...emptySetup(), introDone: true });
  });

  it.each([1, 2, 3] as const)("screen 1.%i: pause flips label, aria-pressed, live region and class", (n) => {
    mockReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    goTo(n);
    expect(container.querySelector(".is-paused")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pause background motion" }));
    const play = screen.getByRole("button", { name: "Play background motion" });
    expect(play).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("intro-live-region")).toHaveTextContent("Background motion paused");
    expect(container.querySelector(".is-paused")).not.toBeNull();
    fireEvent.click(play);
    expect(screen.getByRole("button", { name: "Pause background motion" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("intro-live-region")).toHaveTextContent("Background motion playing");
    expect(container.querySelector(".is-paused")).toBeNull();
  });

  it("the live region is polite and is not the pause button", () => {
    mockReduced(false);
    render(<Harness navigate={vi.fn()} />);
    const live = screen.getByTestId("intro-live-region");
    expect(live).toHaveAttribute("role", "status");
    expect(live).toHaveAttribute("aria-live", "polite");
  });

  it("the paused class stops looping motion only, never entrance motion", () => {
    const css = readFileSync("design-reference/motion.css", "utf8");
    const selectors = css
      .split("{")
      .flatMap((chunk) => chunk.split("}").pop()!.split(","))
      .map((s) => s.trim())
      .filter((s) => s.startsWith(".is-paused"));
    const targets = selectors.map((s) => s.replace(".is-paused", "").trim());
    for (const looping of [".ring-turn", ".counter-turn", ".card-float", ".bloom-turn", ".badge-turn", ".badge-glint"]) {
      expect(targets).toContain(looping);
    }
    for (const t of targets) expect(t).not.toMatch(/motion-once|card-deal|spiral|card-land|gather|fan-out|spin-in|launch/);
  });

  it("entrance nodes are not looping nodes, so the paused class leaves them running", () => {
    mockReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Pause background motion" }));
    const root = container.querySelector(".is-paused")!;
    const once = root.querySelectorAll(".motion-once");
    expect(once.length).toBeGreaterThan(0);
    for (const el of once) {
      expect(el.matches(".ring-turn, .counter-turn, .card-float, .bloom-turn, .badge-turn, .badge-glint")).toBe(false);
    }
    expect(root.querySelectorAll(".ring-turn, .card-float").length).toBeGreaterThan(0);
  });

  it("pause is stored in motionPaused, and nothing else changes in the record", () => {
    mockReduced(false);
    render(<Harness navigate={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Pause background motion" }));
    expect(last).toEqual({ ...emptySetup(), motionPaused: true });
    goTo(2);
    fireEvent.click(screen.getByRole("button", { name: "Play background motion" }));
    expect(last).toEqual(emptySetup());
  });

  it("the stored text carries no extra field after pause and Skip", () => {
    mockReduced(false);
    render(<Harness navigate={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Pause background motion" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    const stored = JSON.parse(serializeSetup(last));
    const before = emptySetup() as Record<string, unknown>;
    const changed = Object.keys(stored).filter((k) => JSON.stringify(stored[k]) !== JSON.stringify(before[k]));
    expect(changed.sort()).toEqual(["introDone", "motionPaused"]);
    expect(Object.keys(stored).sort()).toEqual(Object.keys(before).sort());
  });
});
