import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { Screen05 } from "./Screen05";
import type { SetupScreenProps } from "./types";

function Harness({ initial, editMode, navigate, onRecord }: {
  initial?: Partial<SetupRecord>; editMode?: boolean; navigate: SetupScreenProps["navigate"]; onRecord?: (r: SetupRecord) => void;
}) {
  const [record, setRecord] = useState<SetupRecord>({ ...emptySetup(), ...initial });
  const props = {
    record,
    updateRecord: (u: (r: SetupRecord) => SetupRecord) => setRecord((r) => { const n = u(r); onRecord?.(n); return n; }),
    navigate,
    editMode,
  } as unknown as SetupScreenProps & { editMode?: boolean };
  return <Screen05 {...props} />;
}

describe("Screen 05", () => {
  it("starts empty with the tag, count and a disabled Next", () => {
    render(<Harness navigate={vi.fn()} />);
    expect(screen.getByText("Step 1 of 3")).toBeInTheDocument();
    expect(screen.getAllByText("0 of 5 picked").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(12);
    expect(screen.getByRole("button", { name: "Next, pick spending" })).toBeDisabled();
  });

  it("picks, saves straight away, and fades and disables the rest at five", () => {
    const seen: string[][] = [];
    const navigate = vi.fn();
    render(<Harness navigate={navigate} onRecord={(r) => seen.push(r.values)} />);
    for (const name of ["Home", "Good food", "Health", "Travel", "Style"]) fireEvent.click(screen.getByRole("button", { name }));
    expect(seen.at(-1)).toEqual(["home", "good-food", "health", "travel", "style"]);
    expect(screen.getByRole("button", { name: "Giving" })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("5 of 5 picked");
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(screen.getByRole("button", { name: "Giving" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Next, pick spending" }));
    expect(navigate).toHaveBeenCalledWith("06");
  });

  it("shows saved picks on return", () => {
    render(<Harness navigate={vi.fn()} initial={{ values: ["savings"] }} />);
    expect(screen.getByRole("button", { name: "Savings" })).toHaveAttribute("aria-pressed", "true");
  });

  it("edit mode: no step tag, Save persists the draft, close discards", () => {
    const seen: string[][] = [];
    const navigate = vi.fn();
    const { unmount } = render(<Harness editMode navigate={navigate} initial={{ values: ["home"] }} onRecord={(r) => seen.push(r.values)} />);
    expect(screen.queryByText("Step 1 of 3")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Giving" }));
    expect(seen).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(seen.at(-1)).toEqual(["home", "giving"]);
    expect(navigate).toHaveBeenCalledWith("dashboard");
    unmount();

    const nav2 = vi.fn();
    const saved: string[][] = [];
    render(<Harness editMode navigate={nav2} onRecord={(r) => saved.push(r.values)} />);
    fireEvent.click(screen.getByRole("button", { name: "Giving" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(saved).toHaveLength(0);
    expect(nav2).toHaveBeenCalledWith("dashboard");
  });
});
