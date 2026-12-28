import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { clearArrival, peekArrivalFromLaunch } from "../../setup/arrival";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { INTRO_COPY } from "./introCopy";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";

/** A media query whose answer can change while the screen is mounted. */
function controlReduced(initial: boolean) {
  let matches = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal("matchMedia", (q: string) => ({
    get matches() {
      return matches && q.includes("reduce");
    },
    media: q,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }));
  return (next: boolean) => {
    matches = next;
    act(() => listeners.forEach((fn) => fn()));
  };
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

let clock = 1000;
const tick = () => vi.spyOn(Date, "now").mockReturnValue((clock += 1000));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Intro screens with reduced motion", () => {
  it("shows the finished picture, no pause button, and every heading and button on all three screens", () => {
    controlReduced(true);
    const { container } = render(<Harness navigate={vi.fn()} />);
    for (const id of ["1.1", "1.2", "1.3"] as const) {
      expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY[id].heading);
      expect(screen.getByRole("button", { name: INTRO_COPY[id].button })).toBeEnabled();
      expect(screen.getByRole("button", { name: "Skip" })).toBeEnabled();
      if (INTRO_COPY[id].backLabel) expect(screen.getByRole("button", { name: INTRO_COPY[id].backLabel! })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: /background motion/ })).toBeNull();
      expect(container.querySelector(".is-reduced")).not.toBeNull();
      expect(container.querySelector(".motion-once")).toBeNull();
      expect(container.querySelector(".is-launching")).toBeNull();
      if (id !== "1.3") {
        tick();
        fireEvent.click(screen.getByRole("button", { name: INTRO_COPY[id].button }));
      }
    }
  });

  it("Let’s go opens 2.1 at once, with no Launch and no timers", () => {
    clearArrival();
    controlReduced(true);
    vi.useFakeTimers();
    const navigate = vi.fn();
    const { container } = render(<Harness navigate={navigate} />);
    for (const name of ["Get started", "Show me how"]) {
      tick();
      fireEvent.click(screen.getByRole("button", { name }));
    }
    tick();
    fireEvent.click(screen.getByRole("button", { name: "Let’s go" }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("2.1");
    expect(last.introDone).toBe(true);
    expect(container.querySelector(".is-launching")).toBeNull();
    expect(peekArrivalFromLaunch()).toBe(false); // no Launch ran, so 2.1 has no opening motion
    expect(screen.getByRole("button", { name: "Let’s go" })).not.toHaveAttribute("aria-busy", "true");
  });

  it("Skip opens 2.1 at once", () => {
    controlReduced(true);
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(navigate).toHaveBeenCalledWith("2.1");
    expect(last.introDone).toBe(true);
  });

  it("follows the setting while mounted, in both directions", () => {
    const set = controlReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Pause background motion" })).toBeInTheDocument();
    expect(container.querySelector(".motion-once")).not.toBeNull();
    expect(container.querySelector(".is-reduced")).toBeNull();

    set(true);
    expect(screen.queryByRole("button", { name: /background motion/ })).toBeNull();
    expect(container.querySelector(".motion-once")).toBeNull();
    expect(container.querySelector(".is-reduced")).not.toBeNull();
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY["1.1"].heading);
    expect(screen.getByRole("button", { name: "Get started" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Skip" })).toBeEnabled();

    set(false);
    expect(screen.getByRole("button", { name: "Pause background motion" })).toBeInTheDocument();
    expect(container.querySelector(".is-reduced")).toBeNull();
  });

  it("switching to reduced motion on 1.3 makes Let’s go hand off directly", () => {
    const set = controlReduced(false);
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    for (const name of ["Get started", "Show me how"]) {
      tick();
      fireEvent.click(screen.getByRole("button", { name }));
    }
    set(true);
    tick();
    fireEvent.click(screen.getByRole("button", { name: "Let’s go" }));
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("2.1");
  });
});
