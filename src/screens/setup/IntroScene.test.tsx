import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { INTRO_COPY } from "./IntroScene";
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
  const Screen = SETUP_SCREENS["01"];
  const props = {
    record,
    updateRecord: (u: (r: SetupRecord) => SetupRecord) => setRecord((r) => (last = u(r))),
    navigate,
  } as unknown as SetupScreenProps;
  return <Screen {...props} />;
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("Intro screens 01 to 04", () => {
  it("walks forward and back with the exact words and keeps one scene mounted", () => {
    mockReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    const ring = container.querySelector(".ring-turn");
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY[1].heading);
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    fireEvent.click(screen.getByRole("button", { name: "Show me how" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByRole("heading")).toHaveTextContent("And see how your life and finances can transform");
    expect(container.querySelector(".ring-turn")).toBe(ring);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY[3].heading);
    expect(container.querySelector(".is-still")).not.toBeNull();
    expect(container.querySelector(".intro__pair .motion-once, .intro__pair.motion-once")).toBeNull();
  });

  it("stores the pause choice in the record and keeps it across screens", () => {
    mockReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    const pause = screen.getByRole("button", { name: "Pause background motion" });
    fireEvent.click(pause);
    expect(last.motionPaused).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(screen.getByRole("button", { name: "Play background motion" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".is-paused")).not.toBeNull();
  });

  it("Skip goes straight to 05 and marks the intro done", () => {
    mockReduced(false);
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(navigate).toHaveBeenCalledWith("05");
    expect(last.introDone).toBe(true);
  });

  it("Start my transformation launches, then opens 05 after the burst", () => {
    mockReduced(false);
    vi.useFakeTimers();
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    for (const name of ["Get started", "Show me how", "Continue", "Start my transformation"]) {
      fireEvent.click(screen.getByRole("button", { name }));
    }
    expect(navigate).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(navigate).toHaveBeenCalledWith("05");
  });

  it("with Reduced_Motion: no pause button, finished pictures, 04 goes to 05 at once", () => {
    mockReduced(true);
    const navigate = vi.fn();
    const { container } = render(<Harness navigate={navigate} />);
    expect(screen.queryByRole("button", { name: /background motion/ })).toBeNull();
    expect(container.querySelector(".motion-once")).toBeNull();
    for (const name of ["Get started", "Show me how", "Continue", "Start my transformation"]) {
      fireEvent.click(screen.getByRole("button", { name }));
    }
    expect(navigate).toHaveBeenCalledWith("05");
  });
});
