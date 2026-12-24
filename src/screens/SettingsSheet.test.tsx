import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { SettingsButton, SettingsSheet, type SettingsChoice } from "./SettingsSheet";

function Harness({ onChoose = vi.fn() }: { onChoose?: (c: SettingsChoice) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SettingsButton onOpen={() => setOpen(true)} />
      {open ? (
        <SettingsSheet
          onChoose={(c) => {
            setOpen(false);
            onChoose(c);
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

describe("SettingsSheet", () => {
  it("opens from a 44px button with a labelled dialog, three rows and a close button", async () => {
    render(<Harness />);
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("dialog", { name: "Settings" })).toHaveAttribute("aria-modal", "true");
    for (const name of ["Change my values", "Change my spending types", "Start over", "Close"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  });

  it("closes on Escape and returns focus to the Settings button", async () => {
    render(<Harness />);
    const button = screen.getByRole("button", { name: "Settings" });
    await userEvent.click(button);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("closes with the close button and returns focus", async () => {
    render(<Harness />);
    const button = screen.getByRole("button", { name: "Settings" });
    await userEvent.click(button);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("keeps Tab and Shift+Tab inside the sheet", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Settings" }));
    const names = ["Close", "Change my values", "Change my spending types", "Start over"];
    for (const name of names.slice(1)) {
      await userEvent.tab();
      expect(screen.getByRole("button", { name })).toHaveFocus();
    }
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Start over" })).toHaveFocus();
  });

  it.each([
    ["Change my values", "values"],
    ["Change my spending types", "spending-types"],
    ["Start over", "start-over"],
  ])("row %s reports %s", async (name, choice) => {
    const onChoose = vi.fn();
    render(<Harness onChoose={onChoose} />);
    await userEvent.click(screen.getByRole("button", { name: "Settings" }));
    await userEvent.click(screen.getByRole("button", { name }));
    expect(onChoose).toHaveBeenCalledWith(choice);
  });
});
