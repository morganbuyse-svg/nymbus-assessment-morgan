import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { initialImportState } from "../../setup/importMachine";
import { noSourceNotice } from "../../setup/noSource";
import { emptySetup } from "../../setup/record";
import { NO_BANK_NOTICE, Screen07 } from "./Screen07";
import type { SetupScreenProps } from "./types";

function setup(over: Partial<SetupScreenProps> = {}) {
  const props: SetupScreenProps = {
    record: emptySetup(),
    updateRecord: vi.fn(),
    navigate: vi.fn(),
    importState: initialImportState,
    dispatchImport: vi.fn(),
    bankAvailable: true,
    notice: null,
    startFirstReview: vi.fn(),
    ...over,
  };
  render(<Screen07 {...props} />);
  return props;
}

describe("Screen07", () => {
  it("shows the words and the three points as a list", () => {
    setup();
    expect(screen.getByText("Step 3 of 3")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Connect with Plaid" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((l) => l.textContent)).toEqual([
      "Read-only", "Masked accounts", "Yours to delete",
    ]);
  });
  it("goes back to 2.2", () => {
    const p = setup();
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(p.navigate).toHaveBeenCalledWith("2.2");
  });
  it("starts the bank and sample imports", () => {
    const p = setup();
    fireEvent.click(screen.getByRole("button", { name: "Choose my bank" }));
    expect(p.dispatchImport).toHaveBeenCalledWith({ t: "choose-bank" });
    fireEvent.click(screen.getByRole("button", { name: "Try sample data" }));
    expect(p.dispatchImport).toHaveBeenCalledWith({ t: "choose-sample" });
  });
  it("with no bank offered, shows the notice and focuses sample data", () => {
    const p = setup({ bankAvailable: false });
    fireEvent.click(screen.getByRole("button", { name: "Choose my bank" }));
    expect(screen.getByText(NO_BANK_NOTICE)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try sample data" })).toHaveFocus();
    expect(p.dispatchImport).not.toHaveBeenCalled();
  });
  it("shows the session notice and hides sample data when told to", () => {
    const notice = noSourceNotice({ reviewStarted: true, bankAvailable: true });
    setup({ notice });
    expect(screen.getByText(notice.text)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try sample data" })).toBeNull();
  });
});
