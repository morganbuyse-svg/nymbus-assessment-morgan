import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLauncher } from "../tests/support/fakeLauncher";
import { App } from "./App";
import { DISCRETIONARY } from "./domain/categories";
import { STORAGE_KEY, deserialize } from "./domain/storage";
import { clearSetupMemory, emptySetup, loadSetup, saveSetup } from "./setup/record";
import { DEVICE_FAILED, SERVER_FAILED } from "./setup/deleteRunner";

// Click-throughs inside App: Settings sheet (close and Start over only) and Start over (Dashboard Requirement 13, Onboarding 14.x).
const mk = (id: string, amount: number, category: string, day: string) => ({
  id, store: `Store ${id}`, amount, date: `2026-01-${day}`, category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const purchases = [mk("a", 10, "coffee", "09"), mk("b", 20, "dining", "08")];
const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });

let startOverReply: () => Promise<unknown>;

beforeEach(() => {
  window.localStorage.clear();
  clearSetupMemory();
  saveSetup({
    ...emptySetup(),
    introDone: true,
    values: ["home"],
    spendingTypes: [...DISCRETIONARY],
    source: "sample",
    importDone: true,
    lastWeekCount: 2,
  });
  startOverReply = async () => json({ ok: true });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/start-over") return startOverReply();
      if (url === "/api/config") return json({ bankAvailable: false });
      return json({ purchases });
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

async function toDashboard() {
  const user = userEvent.setup();
  render(<App firstReviewOpen launcher={new FakeLauncher()} />);
  await screen.findByRole("heading", { name: "Would you buy it again?" });
  await user.click(screen.getByRole("button", { name: "Worth it" }));
  await user.click(screen.getByRole("button", { name: "Worth it" }));
  await user.click(await screen.findByRole("button", { name: "Skip" }));
  expect(screen.getByTestId("dashboard")).toBeInTheDocument();
  return user;
}

describe("Settings flow inside App", () => {
  it("moves focus into the sheet, and Escape closes it and returns focus to Settings (7.1, 7.2)", async () => {
    const user = await toDashboard();
    const opener = screen.getByRole("button", { name: "Settings" });
    await user.click(opener);
    expect(screen.getByRole("dialog", { name: "Settings" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("button", { name: "Settings" })).toHaveFocus();
  });

  it("makes the page behind inert while open, keeps Tab inside, and lifts it on close (13.3, 13.4)", async () => {
    const user = await toDashboard();
    const dashboard = screen.getByTestId("dashboard");
    await user.click(screen.getByRole("button", { name: "Settings" }));
    const behind = () => Array.from(document.body.children).filter((el) => el.contains(dashboard)) as HTMLElement[];
    expect(behind().every((el) => el.inert || el.getAttribute("aria-hidden") === "true")).toBe(true);
    await user.tab();
    await user.tab();
    expect(screen.getByRole("dialog", { name: "Settings" })).toContainElement(document.activeElement as HTMLElement);
    await user.keyboard("{Escape}");
    expect(behind().some((el) => el.inert || el.hasAttribute("aria-hidden"))).toBe(false);
  });
  it("no Settings row opens screen 2.1 or 2.2 (Requirement 6 is benched)", async () => {
    const user = await toDashboard();
    await user.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.queryByRole("button", { name: "Change my values" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Change my spending types" })).toBeNull();
    expect(loadSetup().values).toEqual(["home"]);
  });

  it("Start over: Settings → Start over → Yes, delete my data shows screen 01 and clears storage (14.1, 14.2, 14.7)", async () => {
    const user = await toDashboard();
    window.localStorage.setItem("elsewhere", "keep");
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Start over" }));
    expect(screen.getByRole("heading", { name: "Delete everything?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    expect(await screen.findByTestId("setup-screen-1.1")).toBeInTheDocument();
    expect(loadSetup()).toEqual(emptySetup());
    expect(deserialize(window.localStorage.getItem(STORAGE_KEY)).ratings).toEqual({});
    expect(window.localStorage.getItem("elsewhere")).toBe("keep");
  });

  it("Keep my data returns to the dashboard with ratings intact (14.3)", async () => {
    const user = await toDashboard();
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Start over" }));
    await user.click(screen.getByRole("button", { name: "Keep my data" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(Object.keys(deserialize(window.localStorage.getItem(STORAGE_KEY)).ratings)).toHaveLength(2);
  });

  it("shows the busy state while deleting, and the server failure message keeps data (14.8, 14.9, 14.10)", async () => {
    const user = await toDashboard();
    let release!: (v: unknown) => void;
    startOverReply = () => new Promise((r) => (release = r));
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Start over" }));
    await user.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    expect(screen.getByRole("button", { name: "Deleting…" })).toHaveAttribute("aria-busy", "true");
    release(json({}, 500));
    expect(await screen.findByText(SERVER_FAILED)).toBeInTheDocument();
    expect(Object.keys(deserialize(window.localStorage.getItem(STORAGE_KEY)).ratings)).toHaveLength(2);
    expect(loadSetup().importDone).toBe(true);
    expect(screen.getByRole("button", { name: "Yes, delete my data" })).not.toHaveAttribute("aria-busy");
  });

  it("shows the device failure message when the browser refuses to clear (14.11, 14.12)", async () => {
    const user = await toDashboard();
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Start over" }));
    const remove = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await user.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    await waitFor(() => expect(screen.getByText(DEVICE_FAILED)).toBeInTheDocument());
    expect(screen.queryByTestId("setup-screen-1.1")).toBeNull();
    remove.mockRestore();
  });

  it("drops the late answer of a bank check that was still running when the data was deleted (10.11)", async () => {
    saveSetup({ ...loadSetup(), source: "bank" });
    let lateCheck: (v: unknown) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "/api/start-over") return json({ ok: true });
        if (url === "/api/config") return json({ bankAvailable: true });
        if (url === "/api/import/check") return new Promise((r) => (lateCheck = r));
        return json({ purchases });
      }),
    );
    const user = await toDashboard();
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Start over" }));
    await user.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    expect(await screen.findByTestId("setup-screen-1.1")).toBeInTheDocument();
    lateCheck(json({ status: "needs-login" }));
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.getByTestId("setup-screen-1.1")).toBeInTheDocument();
    expect(screen.queryByText("Log in with Plaid")).toBeNull();
    expect(loadSetup()).toEqual(emptySetup());
  });
});
