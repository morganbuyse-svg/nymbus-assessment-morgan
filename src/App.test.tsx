import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, vi } from "vitest";
import { App } from "./App";
import { maskPurchase } from "../server/mask";

// A previous test's App can still save after afterEach runs, so clear before each test too.
import { DISCRETIONARY } from "./domain/categories";
import { clearSetupMemory, emptySetup, saveSetup } from "./setup/record";
// These tests are about review and dashboard, so they start from a finished setup.
beforeEach(() => {
  window.localStorage.clear();
  clearSetupMemory();
  saveSetup({
    ...emptySetup(),
    introDone: true,
    values: ["a"],
    spendingTypes: [...DISCRETIONARY],
    source: "sample",
    importDone: true,
    lastWeekCount: 5,
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe("App", () => {
  it("shows the review screen once purchases load", async () => {
    const purchase = {
      id: "p1", store: "Cafe", amount: 4.5, date: "2026-01-02", category: "coffee",
      isRefund: false, needsCategory: false, pending: false, account: "••42",
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ purchases: [purchase] }) }));
    render(<App firstReviewOpen />);
    expect(screen.getByText("Getting your purchases")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Would you buy it again?" })).toBeInTheDocument();
  });

  it("goes through the first review with buttons, then the ending, then the dashboard", async () => {
    const mk = (id: string, amount: number, category: string, day: string) => ({
      id, store: `Store ${id}`, amount, date: `2026-01-${day}`, category,
      isRefund: false, needsCategory: false, pending: false, account: "••42",
    });
    const purchases = [
      mk("a", 10, "coffee", "09"), mk("b", 20, "dining", "08"), mk("c", 30, "shopping", "07"),
      mk("d", 40, "rides", "06"), mk("e", 50, "going-out", "05"),
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ purchases }) }));
    const user = userEvent.setup();
    render(<App firstReviewOpen />);
    await screen.findByRole("heading", { name: "Would you buy it again?" });
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    await user.click(screen.getByRole("button", { name: "Not worth it" }));
    await user.click(screen.getByRole("button", { name: "Leave out" }));
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    // 4.6 plays over the Dashboard, which stays mounted but hidden and inert underneath.
    expect(await screen.findByTestId("review-ending")).toHaveAttribute("data-step", "first");
    expect(screen.getByTestId("dashboard").parentElement).toHaveAttribute("aria-hidden", "true");
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.queryByTestId("review-ending")).toBeNull();
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(screen.getByText(/worth-it rate/)).toBeInTheDocument();
    expect(screen.getAllByText("$100.00").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: /^Keep rating/ })).toBeNull();
  });

  it("opens Settings from the dashboard and has no row that opens screen 2.1 or 2.2 (onboarding Requirement 6 is benched)", async () => {
    const mk = (id: string, amount: number, category: string, day: string) => ({
      id, store: `Store ${id}`, amount, date: `2026-01-${day}`, category,
      isRefund: false, needsCategory: false, pending: false, account: "••42",
    });
    const purchases = [mk("a", 10, "coffee", "09"), mk("b", 20, "dining", "08")];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ purchases }) }));
    const user = userEvent.setup();
    render(<App firstReviewOpen />);
    await screen.findByRole("heading", { name: "Would you buy it again?" });
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    await user.click(await screen.findByRole("button", { name: "Skip" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.queryByRole("button", { name: "Change my values" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Change my spending types" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(screen.queryByTestId("setup-screen-2.1")).toBeNull();
    expect(screen.queryByTestId("setup-screen-2.2")).toBeNull();
  });
  it("shows only the loading state while purchases load (17.1)", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<App firstReviewOpen />);
    expect(screen.getByText("Getting your purchases")).toBeInTheDocument();
    expect(screen.queryByTestId("review-screen")).toBeNull();
    expect(screen.queryByTestId("review-ending")).toBeNull();
    expect(screen.queryByTestId("dashboard")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("runs the real sample data from first review to a later review, resuming after a reload", async () => {
    const file = JSON.parse(readFileSync("data/sample-transactions.json", "utf8")) as { purchases: unknown[] };
    const purchases = file.purchases.map(maskPurchase).filter((p) => p !== null);
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => ({ ok: true, json: async () => ({ purchases }) })));
    const user = userEvent.setup();
    const currentStore = () => screen.getByRole("group", { name: /Right arrow/ }).getAttribute("aria-label")!.split(",")[0];

    const first = render(<App firstReviewOpen />);
    await screen.findByRole("heading", { name: "Would you buy it again?" });
    expect(currentStore()).toBe("Amazon");
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    expect(currentStore()).toBe("Uber");
    await user.keyboard("{ArrowLeft}");
    expect(currentStore()).toBe("Dead Rabbit");
    await user.keyboard("{ArrowDown}");
    expect(currentStore()).toBe("Starbucks");
    // Reload partway through: a fresh App reads the saved state and resumes at the same card.
    first.unmount();
    render(<App firstReviewOpen />);
    await screen.findByRole("heading", { name: "Would you buy it again?" });
    expect(currentStore()).toBe("Starbucks");
    expect(screen.getByText("4 of 5")).toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(currentStore()).toBe("Blue Bottle Coffee");
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    expect(await screen.findByTestId("review-ending")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(screen.getByText(/worth-it rate/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Keep rating/ }));
    expect(await screen.findByTestId("review-screen")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to dashboard" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Keep rating/ })).toBeEnabled();
  });
});
