import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { Sheet } from "./Sheet";

function Host() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      {open && (
        <Sheet title="Things" onClose={() => setOpen(false)}>
          <button type="button">Inside</button>
        </Sheet>
      )}
    </>
  );
}

function mockReducedMotion(matches: boolean) {
  window.matchMedia = ((query: string) => ({
    matches, media: query, addEventListener() {}, removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  // @ts-expect-error remove the test stub
  delete window.matchMedia;
});

describe("Sheet", () => {
  it("is a modal dialog named by its heading, with focus moved in", async () => {
    render(<Host />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    const dialog = screen.getByRole("dialog", { name: "Things" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  });

  it("keeps focus inside on Tab and Shift+Tab, and hides the page behind", async () => {
    render(<Host />);
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Inside" })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(screen.getByRole("button", { name: "Inside" })).toHaveFocus();
    expect(opener.parentElement).toHaveAttribute("aria-hidden", "true");
  });

  it("closes on Escape and returns focus to the opener", async () => {
    render(<Host />);
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
    expect(opener.parentElement).not.toHaveAttribute("aria-hidden");
  });

  it("closes from the close button and returns focus", async () => {
    render(<Host />);
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("rises by default and shows open straight away under reduced motion", async () => {
    render(<Host />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("dialog")).not.toHaveClass("sheet--static");
  });

  it("has no rise class under reduced motion", async () => {
    mockReducedMotion(true);
    render(<Host />);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByRole("dialog")).toHaveClass("sheet--static");
  });

  it("shows a picture above the heading, with the close button over it", async () => {
    render(
      <Sheet title="Pictured" onClose={() => {}} picture={<svg data-testid="pic" />}>
        <button type="button">Inside</button>
      </Sheet>,
    );
    const dialog = screen.getByRole("dialog", { name: "Pictured" });
    expect(dialog).toHaveClass("sheet--picture");
    const picture = dialog.querySelector('[data-part="sheet-picture"]');
    expect(picture).toContainElement(screen.getByTestId("pic"));
    expect(picture).toContainElement(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  });
  it("has no picture slot when none is given", () => {
    render(<Sheet title="Plain" onClose={() => {}} />);
    expect(screen.getByRole("dialog")).not.toHaveClass("sheet--picture");
  });
});
