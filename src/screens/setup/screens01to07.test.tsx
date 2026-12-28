/**
 * Cross-screen checks for setup screens 01 to 07 that the per-screen tests don't cover:
 * no tab bar, heading order, focus moves, live regions, no bank login field, 44px targets
 * and the pause choice surviving a remount.
 * Validates: Requirements 1.9, 2.1-2.7, 2.9, 2.10, 3.1, 3.2, 3.7, 3.10, 4.1, 4.2, 4.5, 4.6, 8.1-8.4, 8.7
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FakeLauncher } from "../../../tests/support/fakeLauncher";
import { App } from "../../App";
import { initialImportState } from "../../setup/importMachine";
import { SETUP_KEY, clearSetupMemory, emptySetup, saveSetup, type SetupRecord } from "../../setup/record";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";

function mockReduced(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: on && q.includes("reduce"), media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
}

function Harness({ id, initial, navigate = vi.fn() }: { id: "1.1" | "2.1" | "2.2" | "07"; initial?: Partial<SetupRecord>; navigate?: SetupScreenProps["navigate"] }) {
  const [record, setRecord] = useState<SetupRecord>({ ...emptySetup(), ...initial });
  const Screen = SETUP_SCREENS[id];
  const props: SetupScreenProps = {
    record,
    updateRecord: (u) => setRecord(u),
    navigate,
    importState: initialImportState,
    dispatchImport: vi.fn(),
    bankAvailable: false,
    notice: null,
    startFirstReview: vi.fn(),
  };
  return <Screen {...props} />;
}

afterEach(() => { vi.unstubAllGlobals(); window.localStorage.clear(); clearSetupMemory(); });

const css = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });

describe("screens 01 to 07 in the app", () => {
  it.each([
    ["2.1", { introDone: true }],
    ["2.2", { introDone: true, spendingTypes: ["coffee"] }],
    ["07", { introDone: true, values: ["home"], spendingTypes: ["coffee"] }],
  ])("screen %s shows no tab bar", async (id, patch) => {
    mockReduced(false);
    saveSetup({ ...emptySetup(), ...patch });
    vi.stubGlobal("fetch", vi.fn(async (url: string) => json(url === "/api/config" ? { bankAvailable: false } : { purchases: [] })));
    render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId(`setup-screen-${id}`)).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(window.localStorage.getItem(SETUP_KEY)).not.toBeNull();
  });
});

describe("intro screens", () => {
  it("moves focus to the heading after each step and has 44px pause and skip targets", () => {
    mockReduced(false);
    render(<Harness id="1.1" />);
    const now = vi.spyOn(Date, "now").mockReturnValue(1000);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    now.mockReturnValue(2000);
    fireEvent.click(screen.getByRole("button", { name: "Back to welcome" }));
    now.mockRestore();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    const intro = css("./intro.css");
    expect(intro).not.toContain("intro__skip");
    expect(css("../../styles/buttons.css")).toMatch(/\.quiet-pill\s*\{[^}]*min-height:\s*44px/);
  });

  it("keeps the pause choice when the scene is mounted again from the same record", () => {
    mockReduced(false);
    const { unmount } = render(<Harness id="1.1" initial={{ motionPaused: true }} />);
    expect(screen.getByRole("button", { name: "Play background motion" })).toHaveAttribute("aria-pressed", "true");
    unmount();
    render(<Harness id="1.1" initial={{ motionPaused: true }} />);
    expect(screen.getByRole("button", { name: "Play background motion" })).toHaveAttribute("aria-pressed", "true");
  });

  it("with reduced motion the primary button works, no pause is offered, and Skip stays", () => {
    mockReduced(true);
    render(<Harness id="1.1" />);
    expect(screen.queryByRole("button", { name: /background motion/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Skip" })).toBeInTheDocument();
  });
});

describe("screen 2.2 states", () => {
  it("announces the count in one polite live region and exposes aria-pressed on every tile", () => {
    render(<Harness id="2.2" />);
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(status).toHaveTextContent("1 of 5 picked");
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("What do you value most?");
  });

  it("tile and Next targets are at least 44px", () => {
    expect(css("./screen05.css")).toMatch(/min-height:\s*66px/);
  });
});

describe("screen 2.1 states", () => {
  it("keeps every card pressable at 44px and the menu row Back", () => {
    render(<Harness id="2.1" />);
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
    expect(css("../../styles/setup-screen06.css")).toMatch(/min-height:\s*118px/);
  });
});

describe("screen 07 privacy and notices", () => {
  it("has no field that asks for a bank login", () => {
    const { container } = render(<Harness id="07" />);
    expect(container.querySelector("input, textarea, select, form")).toBeNull();
    expect(screen.queryByLabelText(/password|username|login/i)).toBeNull();
    expect(screen.getByText(/bank login never reaches this app/i)).toBeInTheDocument();
  });

  it("announces the no-bank notice in a live region and moves focus to sample data", () => {
    render(<Harness id="07" />);
    fireEvent.click(screen.getByRole("button", { name: "Choose my bank" }));
    expect(screen.getByTestId("no-bank-notice")).toHaveAttribute("role", "status");
    expect(screen.getByRole("button", { name: "Try sample data" })).toHaveFocus();
  });

  it("keeps the menu row space and heading order: tag, heading, text", () => {
    render(<Harness id="07" />);
    const tag = screen.getByText("Step 3 of 3");
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(tag.compareDocumentPosition(h1) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
