import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { initialState } from "../../domain/storage";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { Screen06, type Screen06Edit } from "./Screen06";
import type { SetupScreenProps } from "./types";

function Harness({ start, edit, navigate }: { start?: Partial<SetupRecord>; edit?: Screen06Edit; navigate: SetupScreenProps["navigate"] }) {
  const [record, setRecord] = useState<SetupRecord>({ ...emptySetup(), ...start });
  const props = {
    record,
    updateRecord: (u: (r: SetupRecord) => SetupRecord) => setRecord(u),
    navigate,
    importState: { tag: "idle" },
    dispatchImport: vi.fn(),
    bankAvailable: false,
    notice: null,
    startFirstReview: vi.fn(),
  } as unknown as SetupScreenProps;
  return (
    <>
      <Screen06 {...props} edit={edit} />
      <output data-testid="saved">{record.spendingTypes.join(",")}</output>
    </>
  );
}

describe("Screen06", () => {
  it("shows tag, words and 13 cards; Next disabled until one pick (4.1, 4.2, 4.7)", async () => {
    const navigate = vi.fn();
    render(<Harness navigate={navigate} />);
    expect(screen.getByText("Step 2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Which of these feel like a choice?");
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(13);
    const next = screen.getByRole("button", { name: "Next, bring in purchases" });
    expect(next).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: /Coffee/ }));
    expect(next).toBeEnabled();
    expect(screen.getByRole("button", { name: /Coffee/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("saved")).toHaveTextContent("coffee");
    await userEvent.click(next);
    expect(navigate).toHaveBeenCalledWith("2.2");
  });

  it("shows saved picks and Back goes to 1.3 (4.3, 4.6)", async () => {
    const navigate = vi.fn();
    render(<Harness navigate={navigate} start={{ spendingTypes: ["rides", "dining"] }} />);
    expect(screen.getByRole("button", { name: /Rides/ })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(navigate).toHaveBeenCalledWith("1.3");
  });

  it("Edit_Mode edits a draft, saves, and shows the dashboard (7.5)", async () => {
    const navigate = vi.fn();
    const onSaved = vi.fn();
    const onClose = vi.fn();
    const edit: Screen06Edit = { review: initialState(), purchases: [], onSaved, onClose };
    render(<Harness navigate={navigate} start={{ spendingTypes: ["rides"] }} edit={edit} />);
    expect(screen.queryByText("Step 2 of 3")).not.toBeInTheDocument();
    expect(screen.getByText("1 picked")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Coffee/ }));
    expect(screen.getByText("2 picked")).toBeInTheDocument();
    expect(screen.getByTestId("saved")).toHaveTextContent("rides");
    expect(screen.getByTestId("saved")).not.toHaveTextContent("coffee");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByTestId("saved")).toHaveTextContent("rides,coffee");
    expect(onSaved).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith("dashboard");
  });

  it("Edit_Mode close drops the draft", async () => {
    const onClose = vi.fn();
    const edit: Screen06Edit = { review: initialState(), purchases: [], onSaved: vi.fn(), onClose };
    render(<Harness navigate={vi.fn()} start={{ spendingTypes: ["rides"] }} edit={edit} />);
    await userEvent.click(screen.getByRole("button", { name: /Coffee/ }));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
    expect(screen.getByTestId("saved")).toHaveTextContent("rides");
  });
});
