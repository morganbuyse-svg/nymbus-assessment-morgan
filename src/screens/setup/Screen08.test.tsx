import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { emptySetup } from "../../setup/record";
import type { ImportState } from "../../setup/importMachine";
import { Screen08, importSteps } from "./Screen08";
import { Screen09 } from "./Screen09";
import type { SetupScreenProps } from "./types";

function props(over: Partial<SetupScreenProps> = {}): SetupScreenProps {
  return {
    record: emptySetup(),
    updateRecord: vi.fn(),
    navigate: vi.fn(),
    importState: { tag: "importing", waitingSince: 0, holdUntil: 1500 },
    dispatchImport: vi.fn(),
    bankAvailable: false,
    notice: null,
    startFirstReview: vi.fn(),
    ...over,
  };
}

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: reduce && q.includes("reduce"),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe("importSteps", () => {
  it("maps import states to step statuses", () => {
    const importing: ImportState = { tag: "importing", waitingSince: 0, holdUntil: 1 };
    expect(importSteps(importing).map((s) => s.status)).toEqual(["done", "active", "waiting"]);
    expect(importSteps({ ...importing, ready: 3 })).toEqual([
      { label: "Connected", status: "done" },
      { label: "Collected", status: "done" },
      { label: "Sorting", status: "active" },
    ]);
    expect(importSteps({ tag: "done", lastWeekCount: 1 }).every((s) => s.status === "done")).toBe(true);
  });
});

describe("Screen 08", () => {
  it("shows tag, heading and three steps with spoken status", () => {
    mockReducedMotion(false);
    render(<Screen08 {...props()} />);
    expect(screen.getByText("Private and read-only")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Categorizing your spending" })).toBeInTheDocument();
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual(["ConnectedDone", "CollectingIn progress", "SortingWaiting"]);
    expect(screen.getByTestId("importing-status")).toHaveTextContent("Collecting: In progress");
  });

  it("pause is a 44px toggle that only changes the saved motion setting", () => {
    mockReducedMotion(false);
    const p = props();
    render(<Screen08 {...p} />);
    fireEvent.click(screen.getByRole("button", { name: "Pause background motion" }));
    expect(p.updateRecord).toHaveBeenCalledTimes(1);
    expect(p.dispatchImport).not.toHaveBeenCalled();
    const next = (p.updateRecord as ReturnType<typeof vi.fn>).mock.calls[0][0](p.record);
    expect(next.motionPaused).toBe(true);
  });

  it("shows play and the paused class when paused", () => {
    mockReducedMotion(false);
    render(<Screen08 {...props({ record: { ...emptySetup(), motionPaused: true } })} />);
    expect(screen.getByRole("button", { name: "Play background motion" })).toBeInTheDocument();
    expect(screen.getByTestId("setup-screen-08")).toHaveClass("is-paused");
  });

  it("hides pause with reduced motion", () => {
    mockReducedMotion(true);
    render(<Screen08 {...props()} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("heading", { name: "Categorizing your spending" })).toBeInTheDocument();
  });
});

describe("Screen 09", () => {
  it("uses the last week heading and Classify my choices", () => {
    mockReducedMotion(false);
    const p = props({ record: { ...emptySetup(), lastWeekCount: 6 } });
    render(<Screen09 {...p} />);
    expect(screen.getByRole("heading")).toHaveTextContent("6 purchases in the last week");
    expect(document.body.textContent).not.toMatch(/you chose|chose/i);
    fireEvent.click(screen.getByRole("button", { name: "Classify my choices" }));
    expect(p.startFirstReview).toHaveBeenCalled();
  });

  it("says See my dashboard when nothing came in, and has a pause button", () => {
    mockReducedMotion(false);
    render(<Screen09 {...props({ record: { ...emptySetup(), lastWeekCount: 0 } })} />);
    expect(screen.getByRole("heading")).toHaveTextContent("0 purchases in the last week");
    expect(screen.getByRole("button", { name: "See my dashboard" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pause background motion" })).toBeInTheDocument();
  });

  it("hides pause with reduced motion", () => {
    mockReducedMotion(true);
    render(<Screen09 {...props({ record: { ...emptySetup(), lastWeekCount: 1 } })} />);
    expect(screen.queryByRole("button", { name: /motion/ })).toBeNull();
    expect(screen.getByRole("heading")).toHaveTextContent("1 purchase in the last week");
  });
});
