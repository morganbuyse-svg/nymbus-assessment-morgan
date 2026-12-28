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

  it("goes through the first review with buttons, then nice job, then the dashboard", async () => {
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
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Nice job! $100 went to things you value.");
    expect(screen.getByText("5 of 5")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "See my dashboard" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(screen.getByText("1 more rating to see your rate")).toBeInTheDocument();
    expect(screen.getByText("$100")).toBeInTheDocument();
    expect(screen.getByText("You're all caught up.")).toBeInTheDocument();
  });

  it("opens Settings from the dashboard and reaches Edit_Mode screens 05 and 06, closing back to the dashboard (11.10)", async () => {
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
    await user.click(await screen.findByRole("button", { name: "See my dashboard" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Change my values" }));
    expect(screen.getByTestId("setup-screen-2.2")).toBeInTheDocument();
    expect(screen.queryByText("Step 1 of 3")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Change my spending types" }));
    expect(screen.getByTestId("setup-screen-2.1")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
  });

  it("shows only the loading state while purchases load (17.1)", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    render(<App firstReviewOpen />);
    expect(screen.getByText("Getting your purchases")).toBeInTheDocument();
    expect(screen.queryByTestId("review-screen")).toBeNull();
    expect(screen.queryByTestId("nice-job-screen")).toBeNull();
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
    expect(currentStore()).toBe("Hulu");
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    expect(currentStore()).toBe("Amazon");
    await user.keyboard("{ArrowLeft}");
    expect(currentStore()).toBe("Uber");
    await user.keyboard("{ArrowDown}");
    expect(currentStore()).toBe("Dead Rabbit");

    // Reload partway through: a fresh App reads the saved state and resumes at the same card.
    first.unmount();
    render(<App firstReviewOpen />);
    await screen.findByRole("heading", { name: "Would you buy it again?" });
    expect(currentStore()).toBe("Dead Rabbit");
    expect(screen.getByText("4 of 5")).toBeInTheDocument();
    await user.keyboard("{ArrowRight}");
    expect(currentStore()).toBe("Shake Shack");
    await user.click(screen.getByRole("button", { name: "Worth it" }));

    expect(await screen.findByTestId("nice-job-screen")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "See my dashboard" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(screen.getByText("1 more rating to see your rate")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Review 5 more" }));
    expect(await screen.findByTestId("review-screen")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to dashboard" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue review" })).toBeEnabled();
  });
});
