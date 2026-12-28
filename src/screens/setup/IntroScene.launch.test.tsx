import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { clearArrival, peekArrivalFromLaunch } from "../../setup/arrival";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { STEP_LOCK_MS } from "../../setup/introReducer";
import { INTRO_MOTION } from "./introMotion";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";

// Requirements 3.5, 7.1, 7.2, 7.3, 7.4

const LAUNCH_MS = Math.round(Math.max(...INTRO_MOTION.launch.map((a) => a.duration)) * 1000);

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

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const anyDisabled = () => screen.getAllByRole("button").some((b) => (b as HTMLButtonElement).disabled);

/** Moves to 1.3 past the lock window and taps "Let’s go" once, which starts the Launch. */
function startLaunch() {
  click("Get started");
  wait(STEP_LOCK_MS + 50);
  click("Show me how");
  wait(STEP_LOCK_MS + 50);
  expect(anyDisabled()).toBe(false);
  click("Let’s go");
}

beforeEach(() => {
  clearArrival();
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
  last = emptySetup();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("The Launch and quick taps", () => {
  it("the Launch lasts time-launch (950ms), then opens 2.1 once", () => {
    expect(LAUNCH_MS).toBe(950);
    const navigate = vi.fn();
    const { container } = render(<Harness navigate={navigate} />);
    startLaunch();
    expect(container.querySelector(".is-launching")).not.toBeNull();
    wait(LAUNCH_MS - 1);
    expect(navigate).not.toHaveBeenCalled();
    wait(1);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("2.1");
    expect(last.introDone).toBe(true);
    wait(5000);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("no control is disabled on 1.1, 1.2 or 1.3 before the Launch", () => {
    render(<Harness navigate={vi.fn()} />);
    expect(anyDisabled()).toBe(false);
    click("Get started");
    wait(STEP_LOCK_MS + 50);
    expect(anyDisabled()).toBe(false);
    click("Show me how");
    wait(STEP_LOCK_MS + 50);
    expect(anyDisabled()).toBe(false);
  });

  it("a double tap on Get started moves one screen only", () => {
    render(<Harness navigate={vi.fn()} />);
    click("Get started");
    expect(screen.getByRole("button", { name: "Show me how" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show me how" }));
    expect(screen.getByRole("button", { name: "Show me how" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Let’s go" })).toBeNull();
  });

  it("a double tap on Let’s go starts one Launch and navigates once", () => {
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    startLaunch();
    click("Let’s go");
    wait(LAUNCH_MS * 3);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("Back, Skip and a second Let’s go during the Launch change nothing", () => {
    const navigate = vi.fn();
    const { container } = render(<Harness navigate={navigate} />);
    startLaunch();
    wait(100);
    click("Back to intro");
    click("Skip");
    fireEvent.click(container.querySelector(".intro__actions button") as HTMLElement);
    expect(navigate).not.toHaveBeenCalled();
    expect(container.querySelector("[data-intro-step]")).toHaveAttribute("data-intro-step", "1.3");
    expect(container.querySelector(".is-launching")).not.toBeNull();
    // The Launch still ends on its original schedule, with one hand-off.
    wait(LAUNCH_MS - 100);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("2.1");
    wait(5000);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("unmounting during the Launch never navigates", () => {
    const navigate = vi.fn();
    const { unmount } = render(<Harness navigate={navigate} />);
    startLaunch();
    unmount();
    wait(LAUNCH_MS * 2);
    expect(navigate).not.toHaveBeenCalled();
  });
  it("sets the arrival flag only when the Launch played, just before 2.1 opens (Requirement 9.2)", () => {
    const navigate = vi.fn(() => expect(peekArrivalFromLaunch()).toBe(true));
    render(<Harness navigate={navigate} />);
    expect(peekArrivalFromLaunch()).toBe(false);
    startLaunch();
    wait(LAUNCH_MS - 1);
    expect(peekArrivalFromLaunch()).toBe(false);
    wait(1);
    expect(navigate).toHaveBeenCalledWith("2.1");
    expect(peekArrivalFromLaunch()).toBe(true);
  });
  it("does not set the arrival flag on Skip", () => {
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    click("Skip");
    expect(navigate).toHaveBeenCalledWith("2.1");
    expect(peekArrivalFromLaunch()).toBe(false);
  });
});
