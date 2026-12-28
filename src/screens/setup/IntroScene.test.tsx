import { act, fireEvent, render, screen } from "@testing-library/react";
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
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); vi.restoreAllMocks(); });

describe("Intro screens 1.1 to 1.3", () => {
  it("walks forward and back with the exact words and keeps one scene mounted", () => {
    mockReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    const ring = container.querySelector(".ring-turn");
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY["1.1"].heading);
    expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
    vi.spyOn(Date, "now").mockReturnValue(1000);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY["1.2"].heading);
    // Taps inside the lock window are ignored.
    fireEvent.click(screen.getByRole("button", { name: "Show me how" }));
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY["1.2"].heading);
    vi.spyOn(Date, "now").mockReturnValue(2000);
    fireEvent.click(screen.getByRole("button", { name: "Show me how" }));
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY["1.3"].heading);
    expect(container.querySelector(".ring-turn")).toBe(ring);
    vi.spyOn(Date, "now").mockReturnValue(3000);
    fireEvent.click(screen.getByRole("button", { name: "Back to intro" }));
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY["1.2"].heading);
    expect(container.querySelector(".is-still")).not.toBeNull();
    expect(container.querySelector(".intro__pair")).toBeNull();
  });

  it("stores the pause choice in the record and keeps it across screens", () => {
    mockReduced(false);
    const { container } = render(<Harness navigate={vi.fn()} />);
    const pause = screen.getByRole("button", { name: "Pause background motion" });
    fireEvent.click(pause);
    expect(last.motionPaused).toBe(true);
    expect(screen.getByTestId("intro-live-region")).toHaveTextContent("Background motion paused");
    fireEvent.click(screen.getByRole("button", { name: "Play background motion" }));
    expect(screen.getByTestId("intro-live-region")).toHaveTextContent("Background motion playing");
    fireEvent.click(screen.getByRole("button", { name: "Pause background motion" }));
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(screen.getByRole("button", { name: "Play background motion" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".is-paused")).not.toBeNull();
  });

  it("Skip goes straight to 2.1 and marks the intro done", () => {
    mockReduced(false);
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    expect(navigate).toHaveBeenCalledWith("2.1");
    expect(last.introDone).toBe(true);
  });

  it("Let’s go launches, then opens 2.1 after the burst, and not after unmount", () => {
    mockReduced(false);
    vi.useFakeTimers();
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    for (const name of ["Get started", "Show me how", "Let’s go"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      act(() => { vi.advanceTimersByTime(500); });
    }
    expect(navigate).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1000); });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith("2.1");
  });

  it("clears the launch timer on unmount", () => {
    mockReduced(false);
    vi.useFakeTimers();
    const navigate = vi.fn();
    const { unmount } = render(<Harness navigate={navigate} />);
    for (const name of ["Get started", "Show me how", "Let’s go"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      act(() => { vi.advanceTimersByTime(500); });
    }
    unmount();
    act(() => { vi.advanceTimersByTime(2000); });
    expect(navigate).not.toHaveBeenCalled();
  });

  it("with Reduced_Motion: no pause button, finished pictures, 1.3 goes to 2.1 at once", () => {
    mockReduced(true);
    const navigate = vi.fn();
    const { container } = render(<Harness navigate={navigate} />);
    expect(screen.queryByRole("button", { name: /background motion/ })).toBeNull();
    expect(container.querySelector(".motion-once")).toBeNull();
    let t = 1000;
    for (const name of ["Get started", "Show me how", "Let’s go"]) {
      vi.spyOn(Date, "now").mockReturnValue((t += 1000));
      fireEvent.click(screen.getByRole("button", { name }));
    }
    expect(navigate).toHaveBeenCalledWith("2.1");
  });
});
