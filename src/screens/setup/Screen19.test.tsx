import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLauncher } from "../../../tests/support/fakeLauncher";
import { App } from "../../App";
import { STORAGE_KEY, deserialize, initialState, serialize } from "../../domain/storage";
import { SETUP_KEY, clearSetupMemory, emptySetup, loadSetup, saveSetup } from "../../setup/record";
import { DEVICE_FAILED, ResetAppContext, SERVER_FAILED, Screen19 } from "./Screen19";
import type { SetupScreenProps } from "./types";

const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });
const props = (navigate = vi.fn()): SetupScreenProps => ({
  record: emptySetup(),
  updateRecord: vi.fn(),
  navigate,
  importState: { tag: "idle" },
  dispatchImport: vi.fn(),
  bankAvailable: false,
  notice: null,
  startFirstReview: vi.fn(),
});

beforeEach(() => {
  window.localStorage.clear();
  clearSetupMemory();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe("Screen 19", () => {
  it("shows the exact words, focuses the heading, and Keep, close and Escape go to the dashboard", async () => {
    const navigate = vi.fn();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<Screen19 {...props(navigate)} />);
    const heading = screen.getByRole("heading", { name: "Delete everything?" });
    expect(heading).toHaveFocus();
    expect(
      screen.getByText("This ends the bank connection and removes your purchases, categories and ratings. It can't be undone."),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Keep my data" }));
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await userEvent.keyboard("{Escape}");
    expect(navigate).toHaveBeenCalledTimes(3);
    expect(navigate).toHaveBeenCalledWith("dashboard");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("on success clears every worth-it/ key and resets the app, leaving other keys alone", async () => {
    window.localStorage.setItem("worth-it/review", "x");
    window.localStorage.setItem("worth-it/other", "y");
    window.localStorage.setItem("elsewhere", "z");
    saveSetup({ ...emptySetup(), introDone: true });
    vi.stubGlobal("fetch", vi.fn(async () => json({ ok: true })));
    const reset = vi.fn();
    render(
      <ResetAppContext.Provider value={reset}>
        <Screen19 {...props()} />
      </ResetAppContext.Provider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    await waitFor(() => expect(reset).toHaveBeenCalledTimes(1));
    expect(window.localStorage.getItem("worth-it/review")).toBeNull();
    expect(window.localStorage.getItem("worth-it/other")).toBeNull();
    expect(window.localStorage.getItem(SETUP_KEY)).toBeNull();
    expect(window.localStorage.getItem("elsewhere")).toBe("z");
    expect(loadSetup()).toEqual(emptySetup()); // memory copy is gone too
  });

  it("stays put with a plain message when the server fails, and can try again", async () => {
    window.localStorage.setItem("worth-it/review", "x");
    let fail = true;
    vi.stubGlobal("fetch", vi.fn(async () => (fail ? json({}, 500) : json({ ok: true }))));
    const reset = vi.fn();
    render(
      <ResetAppContext.Provider value={reset}>
        <Screen19 {...props()} />
      </ResetAppContext.Provider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    expect(await screen.findByText(SERVER_FAILED)).toBeInTheDocument();
    expect(window.localStorage.getItem("worth-it/review")).toBe("x");
    expect(reset).not.toHaveBeenCalled();
    const again = screen.getByRole("button", { name: "Yes, delete my data" });
    expect(again).not.toHaveAttribute("aria-busy");
    fail = false;
    await userEvent.click(again);
    await waitFor(() => expect(reset).toHaveBeenCalled());
  });

  it("says so when the server worked but this device could not be cleared", async () => {
    window.localStorage.setItem("worth-it/review", "x");
    vi.stubGlobal("fetch", vi.fn(async () => json({ ok: true })));
    const remove = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const reset = vi.fn();
    render(
      <ResetAppContext.Provider value={reset}>
        <Screen19 {...props()} />
      </ResetAppContext.Provider>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    expect(await screen.findByText(DEVICE_FAILED)).toBeInTheDocument();
    expect(reset).not.toHaveBeenCalled();
    remove.mockRestore();
    await userEvent.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    await waitFor(() => expect(reset).toHaveBeenCalled());
    expect(window.localStorage.getItem("worth-it/review")).toBeNull();
  });

  it("is busy while running and ignores a second activation", async () => {
    let release: (v: unknown) => void = () => {};
    const fetchMock = vi.fn(() => new Promise((r) => (release = r)));
    vi.stubGlobal("fetch", fetchMock);
    render(
      <ResetAppContext.Provider value={vi.fn()}>
        <Screen19 {...props()} />
      </ResetAppContext.Provider>,
    );
    const button = screen.getByRole("button", { name: "Yes, delete my data" });
    await userEvent.click(button);
    expect(button).toHaveAttribute("aria-busy", "true");
    await userEvent.click(button);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    release(json({ ok: true }));
  });

  it("the next visit looks new: App shows screen 01 and the saved data is empty", async () => {
    saveSetup({ ...emptySetup(), introDone: true, values: ["a"], source: "sample", importDone: true, lastWeekCount: 2 });
    window.localStorage.setItem(STORAGE_KEY, serialize({ ...initialState(), ratings: { p1: "worth-it" } }));
    // What the sheet does on success.
    const { clearDeviceData } = await import("./Screen19");
    clearDeviceData();
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (url === "/api/config" ? json({ bankAvailable: false }) : json({}, 500))));
    render(<App launcher={new FakeLauncher()} />);
    expect(await screen.findByTestId("setup-screen-1.1")).toBeInTheDocument();
    expect(loadSetup()).toEqual(emptySetup());
    expect(deserialize(window.localStorage.getItem(STORAGE_KEY)).ratings).toEqual({});
  });
});
