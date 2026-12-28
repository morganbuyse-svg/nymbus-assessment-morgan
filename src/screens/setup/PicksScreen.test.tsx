/**
 * Screens 2.1 and 2.2 (onboarding Requirements 1 to 5, 10 and 11). Reached through the registry,
 * with a small harness that holds the record the way the shell does.
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../App";
import { FakeLauncher } from "../../../tests/support/fakeLauncher";
import { clearArrival } from "../../setup/arrival";
import { initialImportState } from "../../setup/importMachine";
import {
  DEFAULT_TYPE_IDS,
  REWARDS,
  SPENDING_TYPES,
  type OnboardingScreenId,
} from "../../setup/onboardingPicks";
import { clearSetupMemory, emptySetup, loadSetup, saveSetup, type SetupRecord } from "../../setup/record";
import { clearVisitPicks, getVisitPicks, setVisitPicks } from "../../setup/visitPicks";
import { ONBOARDING_SCREENS, PICK_MESSAGE } from "./onboardingCopy";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";
function mockReduced(on: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: on && q.includes("reduce"), media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
}
let records: SetupRecord[] = [];
function Harness({ id, initial, navigate }: { id: OnboardingScreenId; initial?: Partial<SetupRecord>; navigate: SetupScreenProps["navigate"] }) {
  const [record, setRecord] = useState<SetupRecord>({ ...emptySetup(), ...initial });
  const Screen = SETUP_SCREENS[id];
  const props: SetupScreenProps = {
    record,
    updateRecord: (u) => setRecord((r) => { const n = u(r); records.push(n); return n; }),
    navigate,
    importState: initialImportState,
    dispatchImport: vi.fn(),
    bankAvailable: false,
    notice: null,
    startFirstReview: vi.fn(),
  };
  return <Screen {...props} />;
}
function open(id: OnboardingScreenId, initial?: Partial<SetupRecord>) {
  const navigate = vi.fn();
  const view = render(<Harness id={id} initial={initial} navigate={navigate} />);
  return { navigate, ...view };
}
const names = () => screen.getAllByRole("button").filter((b) => b.hasAttribute("aria-pressed")).map((b) => b.textContent?.trim());
const pressed = () => screen.queryAllByRole("button", { pressed: true }).map((b) => b.textContent?.trim());
const tile = (name: string) => screen.getByRole("button", { name });
beforeEach(() => {
  mockReduced(false);
  records = [];
  clearVisitPicks();
  clearArrival();
  clearSetupMemory();
  window.localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
  clearSetupMemory();
});
describe("words, tiles and order (Requirements 1.1 to 1.5, 2.1 to 2.4)", () => {
  it.each(["2.1", "2.2"] as const)("%s shows the heading and text from ONBOARDING_SCREENS", (id) => {
    open(id);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(ONBOARDING_SCREENS[id].heading);
    expect(screen.getByText(ONBOARDING_SCREENS[id].text)).toBeInTheDocument();
    expect(ONBOARDING_SCREENS["2.1"].heading).toBe("Which of these feel like a choice?");
    expect(ONBOARDING_SCREENS["2.2"].heading).toBe("What feels the most rewarding?");
    expect(ONBOARDING_SCREENS["2.2"].text).toBe("Pick anything you’re glad to spend on.");
  });
  it("2.1 lists the 24 spending types in order, with no 'No category' tile, and the first 12 picked", () => {
    open("2.1");
    expect(names()).toEqual(SPENDING_TYPES.map((t) => t.label));
    expect(names()).toHaveLength(24);
    expect(names().join(" ")).not.toMatch(/no category|needs a category/i);
    expect(pressed()).toEqual(SPENDING_TYPES.slice(0, 12).map((t) => t.label));
    expect(DEFAULT_TYPE_IDS).toHaveLength(12);
    expect(names().slice(0, 4)).toEqual(["Dining out", "Fast food", "Coffee", "Going out"]);
  });
  it("2.2 lists the 12 rewards in order with none picked", () => {
    open("2.2");
    expect(names()).toEqual(REWARDS.map((t) => t.label));
    expect(pressed()).toEqual([]);
  });
  it("shows the saved picks, not the defaults, when the record has them", () => {
    open("2.1", { spendingTypes: ["coffee", "pets"] });
    expect(pressed()).toEqual(["Coffee", "Pets"]);
    open("2.2", { values: ["home"] });
    expect(pressed()).toContain("Home");
  });
});
describe("picking, and the message (Requirements 3.1 to 3.7, 4.1 to 4.7)", () => {
  it("a tap picks and unpicks, with aria-pressed and a check only when picked", async () => {
    open("2.2");
    const user = userEvent.setup();
    expect(tile("Home")).toHaveAttribute("aria-pressed", "false");
    expect(within(tile("Home")).queryByTestId("choice-tile-check")).toBeNull();
    await user.click(tile("Home"));
    expect(tile("Home")).toHaveAttribute("aria-pressed", "true");
    expect(within(tile("Home")).getByTestId("choice-tile-check")).toBeInTheDocument();
    await user.click(tile("Home"));
    expect(tile("Home")).toHaveAttribute("aria-pressed", "false");
  });
  it("has no limit: all 12 rewards can be picked, with no tile disabled or faded", async () => {
    const { container } = open("2.2");
    const user = userEvent.setup();
    for (const r of REWARDS) await user.click(tile(r.label));
    expect(pressed()).toHaveLength(12);
    for (const b of screen.getAllByRole("button", { pressed: true })) expect(b).toBeEnabled();
    expect(container.querySelector(".choice-tile--faded")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("12 picked");
  });
  it("all 24 spending types can be picked too", async () => {
    open("2.1");
    const user = userEvent.setup();
    for (const t of SPENDING_TYPES.slice(12)) await user.click(tile(t.label));
    expect(pressed()).toHaveLength(24);
  });
  it("with nothing picked, the button stays enabled, shows the message as an alert and does not move on", async () => {
    const { navigate } = open("2.2");
    const user = userEvent.setup();
    const next = screen.getByRole("button", { name: "Next" });
    expect(next).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(next);
    expect(screen.getByRole("alert")).toHaveTextContent(PICK_MESSAGE);
    expect(navigate).not.toHaveBeenCalled();
    expect(records).toEqual([]);
    // The message takes the place of the status line on 2.2 (Requirement 4.7).
    expect(screen.queryByRole("status")).toBeNull();
    await user.click(tile("Home"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("1 picked");
  });
  it("2.1 with every default turned off shows the message too", async () => {
    const { navigate } = open("2.1");
    const user = userEvent.setup();
    for (const t of SPENDING_TYPES.slice(0, 12)) await user.click(tile(t.label));
    expect(pressed()).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });
  it("2.2 says 'Pick as many as you like' with none picked, and 'N picked' in a polite status", async () => {
    open("2.2");
    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Pick as many as you like");
    await userEvent.click(tile("Home"));
    await userEvent.click(tile("Health"));
    expect(screen.getByRole("status")).toHaveTextContent("2 picked");
  });
  it("2.2 shows no calculation or total", () => {
    const { container } = open("2.2");
    expect(container.textContent).not.toMatch(/\$|%|rate|total/i);
  });
});
describe("setup steps and Back (Requirements 5.1 to 5.9)", () => {
  it.each([
    ["2.1", 1, "1 of 3", "2.2", "1.3"],
    ["2.2", 2, "2 of 3", "3.1", "2.1"],
  ] as const)("%s: step %i of 3, words '%s', Next goes to %s and Back to %s", async (id, step, words, next, back) => {
    const { navigate, container } = open(id, { spendingTypes: ["coffee"], values: ["home"] });
    const bar = screen.getByRole("img", { name: `Step ${step} of 3` });
    expect(bar.querySelectorAll(".progress-bar__step")).toHaveLength(3);
    expect(bar.querySelectorAll(".progress-bar__step--done")).toHaveLength(step);
    expect(screen.getByText(words)).toBeInTheDocument();
    expect(container.querySelector(".tag")).toBeNull();
    expect(screen.queryByText(/^Step \d of 3$/)).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(navigate).toHaveBeenLastCalledWith(next);
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(navigate).toHaveBeenLastCalledWith(back);
  });
  it("Next writes only the screen's own field, and taps write nothing before it", async () => {
    const { navigate } = open("2.1");
    const user = userEvent.setup();
    await user.click(tile("Pets"));
    await user.click(tile("Coffee"));
    expect(records).toEqual([]);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(records).toHaveLength(1);
    expect(records[0].values).toEqual([]);
    expect(records[0].spendingTypes).toContain("pets");
    expect(records[0].spendingTypes).not.toContain("coffee");
    expect(navigate).toHaveBeenCalledWith("2.2");
  });
  it("2.2 Next writes values and leaves spending types alone", async () => {
    open("2.2", { spendingTypes: ["coffee"] });
    await userEvent.click(tile("Savings"));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(records[0]).toMatchObject({ values: ["savings"], spendingTypes: ["coffee"] });
  });
  it("keeps the picks after Back within the visit, with or without any picked", async () => {
    const first = open("2.2");
    await userEvent.click(tile("Travel"));
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(getVisitPicks("2.2")).toEqual(["travel"]);
    first.unmount();
    open("2.2");
    expect(pressed()).toEqual(["Travel"]);
    cleanupAll();
    setVisitPicks("2.1", []);
    open("2.1");
    expect(pressed()).toEqual([]); // an emptied screen stays empty, it does not go back to the defaults
  });
});
function cleanupAll() {
  document.body.innerHTML = "";
}
describe("start over when left, and Delete everything (Requirements 10.6 to 10.8)", () => {
  function stub() {
    const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
    vi.stubGlobal("fetch", vi.fn(async (url: string) => json(url === "/api/config" ? { bankAvailable: false } : { purchases: [] })));
  }
  async function toSpending() {
    mockReduced(true);
    stub();
    render(<App launcher={new FakeLauncher()} />);
    fireEvent.click(await screen.findByRole("button", { name: "Skip" }));
    return screen.findByTestId("setup-screen-2.1");
  }
  it("tapping through reaches 2.1 and 2.2, and nothing is saved until Next", async () => {
    await toSpending();
    await userEvent.click(tile("Pets"));
    expect(loadSetup().spendingTypes).toEqual([]);
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(loadSetup().spendingTypes).toContain("pets");
    expect(await screen.findByTestId("setup-screen-2.2")).toBeInTheDocument();
  });
  it.each(["2.1", "2.2"])("leaving on %s and loading again opens 1.1, with the defaults again and the pause choice kept", async (where) => {
    saveSetup({ ...emptySetup(), motionPaused: true });
    const first = await toSpending();
    expect(first).toBeInTheDocument();
    await userEvent.click(tile("Pets"));
    if (where === "2.2") {
      await userEvent.click(screen.getByRole("button", { name: "Next" }));
      await screen.findByTestId("setup-screen-2.2");
    }
    // A reload: the screens go, the visit's memory goes, the record loads from storage.
    cleanupAll();
    clearVisitPicks();
    clearArrival();
    document.body.innerHTML = '<div id="root"></div>';
    const second = render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId("setup-screen-1.1")).toBeInTheDocument();
    expect(loadSetup()).toMatchObject({ introDone: false, spendingTypes: [], values: [], motionPaused: true });
    fireEvent.click(screen.getByRole("button", { name: "Skip" }));
    await screen.findByTestId("setup-screen-2.1");
    expect(pressed()).toEqual(SPENDING_TYPES.slice(0, 12).map((t) => t.label));
    second.unmount();
  });
  it("a record with both picks saved opens where it did before", async () => {
    mockReduced(true);
    stub();
    saveSetup({ ...emptySetup(), introDone: true, spendingTypes: ["coffee"], values: ["home"] });
    render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId("setup-screen-3.1")).toBeInTheDocument();
  });
});
describe("keyboard, screen reader, privacy and ids (Requirements 10.5, 11.1 to 11.7)", () => {
  it.each(["2.1", "2.2"] as const)("%s: focus moves to the heading when it opens", (id) => {
    open(id);
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });
  it("Enter and Space press a tile", async () => {
    open("2.2");
    const user = userEvent.setup();
    tile("Home").focus();
    await user.keyboard("{Enter}");
    expect(tile("Home")).toHaveAttribute("aria-pressed", "true");
    await user.keyboard(" ");
    expect(tile("Home")).toHaveAttribute("aria-pressed", "false");
  });
  it("every tile has a spoken name, and its drawing is hidden from the screen reader", () => {
    const { container } = open("2.1");
    for (const b of screen.getAllByRole("button").filter((x) => x.hasAttribute("aria-pressed"))) {
      expect(b).toHaveAccessibleName();
    }
    for (const svg of container.querySelectorAll(".choice-tile svg")) expect(svg.closest("[aria-hidden='true']")).not.toBeNull();
  });
  it("has the tiles in a list named for the screen", () => {
    open("2.1");
    expect(screen.getByRole("list", { name: "Spending types" })).toBeInTheDocument();
    cleanupAll();
    open("2.2");
    expect(screen.getByRole("list", { name: "Rewards" })).toBeInTheDocument();
  });
  it("has no input element, and makes no network call", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const { container } = open("2.2");
    await userEvent.click(tile("Home"));
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(container.querySelector("input, textarea, select, form")).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
  it("the order in the page is menu row, heading, text, tiles, button", () => {
    const { container } = open("2.2");
    const order = ["[data-part='menu-row']", "h1", ".onboarding__text", ".onboarding__list", ".button-primary"].map(
      (s) => container.querySelector(s) as Element,
    );
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING, String(i)).toBeTruthy();
    }
  });
  it("no source file names the old screen ids '05' or '06'", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const walk = (d: string): string[] => readdirSync(d).flatMap((n) => {
      const p = `${d}/${n}`;
      return statSync(p).isDirectory() ? walk(p) : [p];
    });
    const hits = walk("src")
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
      .filter((f) => /["'`]0[56]["'`]/.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});
