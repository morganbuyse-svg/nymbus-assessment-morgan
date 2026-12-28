import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { initialImportState } from "../../setup/importMachine";
import { emptySetup } from "../../setup/record";
import { problemContent } from "../../setup/problems";
import { Screen20 } from "./Screen20";
import { Screen21 } from "./Screen21";
import { Screen22 } from "./Screen22";
import { Screen25 } from "./Screen25";
import { Screen26 } from "./Screen26";
import type { SetupScreenProps } from "./types";

function props(): SetupScreenProps {
  return {
    record: emptySetup(),
    updateRecord: vi.fn(),
    navigate: vi.fn(),
    importState: initialImportState,
    dispatchImport: vi.fn(),
    bankAvailable: true,
    notice: null,
    startFirstReview: vi.fn(),
  };
}

const CASES = [
  ["closed", Screen20],
  ["error", Screen21],
  ["slow", Screen22],
  ["no-recent", Screen25],
  ["server-down", Screen26],
] as const;

describe("ProblemScreen wrappers", () => {
  it.each(CASES)("%s shows its words, focuses and announces the heading, and Try again retries", (kind, Comp) => {
    const p = props();
    const { container } = render(<Comp {...p} />);
    const c = problemContent(kind);
    const h = screen.getByRole("heading", { name: c.heading });
    expect(h).toHaveFocus();
    expect(screen.getByRole("status")).toHaveTextContent(c.heading);
    expect(screen.getByText(c.body)).toBeInTheDocument();
    expect(container.querySelector('[data-part="picture-standard"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(p.dispatchImport).toHaveBeenCalledWith({ t: "retry" });
  });

  it("offers sample data on 20, 21, 22 and 25 but not 26", () => {
    for (const [kind, Comp] of CASES) {
      const p = props();
      const { unmount } = render(<Comp {...p} />);
      const sample = screen.queryByRole("button", { name: "Try sample data" });
      if (kind === "server-down") expect(sample).toBeNull();
      else {
        fireEvent.click(sample!);
        expect(p.dispatchImport).toHaveBeenCalledWith({ t: "choose-sample" });
      }
      unmount();
    }
  });

  it("shows Connect a different bank only on 25", () => {
    const p = props();
    render(<Screen25 {...p} />);
    fireEvent.click(screen.getByRole("button", { name: "Connect a different bank" }));
    expect(p.dispatchImport).toHaveBeenCalledWith({ t: "choose-bank" });
  });

  it("has no different-bank button on 20", () => {
    render(<Screen20 {...props()} />);
    expect(screen.queryByRole("button", { name: "Connect a different bank" })).toBeNull();
  });

  it("goes back to connect, except on 22", () => {
    const p = props();
    const { unmount } = render(<Screen21 {...p} />);
    fireEvent.click(screen.getByRole("button", { name: "Back to connect" }));
    expect(p.navigate).toHaveBeenCalledWith("3.1");
    unmount();
    render(<Screen22 {...props()} />);
    expect(screen.queryByRole("button", { name: "Back to connect" })).toBeNull();
  });
});
