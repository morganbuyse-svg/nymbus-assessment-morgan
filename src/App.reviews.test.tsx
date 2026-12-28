/**
 * The Reviews screens inside the whole App, with sample-shaped purchases: the First review and its ending,
 * Back from card one, a Later review through a month change, Done, the three later endings, reopening,
 * loading and failure, and the Dashboard under an ending.
 * Setup is already finished in each test (the import itself is covered by tests/flows/setupFlows.test.tsx).
 */
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { DISCRETIONARY } from "./domain/categories";
import { initialState, serialize, STORAGE_KEY } from "./domain/storage";
import type { Purchase, ReviewState } from "./domain/types";
import { clearSetupMemory, emptySetup, saveSetup } from "./setup/record";

const mk = (id: string, store: string, category: string, date: string, amount: number): Purchase => ({
  id, store, amount, date, category, isRefund: false, needsCategory: false, pending: false, account: "••42",
});

/** Five stores in five categories, newest first: the First review. */
const FIRST = [
  mk("f1", "Cafe One", "coffee", "2026-12-24", 10),
  mk("f2", "Diner Two", "dining", "2026-12-23", 20),
  mk("f3", "Shop Three", "shopping", "2026-12-22", 30),
  mk("f4", "Ride Four", "rides", "2026-12-21", 40),
  mk("f5", "Club Five", "going-out", "2026-12-20", 50),
];
/** Older purchases across a month change: the Later review. */
const LATER = [
  mk("l1", "Cafe Six", "coffee", "2026-12-10", 6),
  mk("l2", "Diner Seven", "dining", "2026-12-05", 7),
  mk("l3", "Shop Eight", "shopping", "2026-11-28", 8),
  mk("l4", "Ride Nine", "rides", "2026-11-20", 9),
];
const ALL = [...FIRST, ...LATER];
const FIRST_IDS = FIRST.map((p) => p.id);

const storeFetch = (purchases: Purchase[]) =>
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ purchases }) }));
const seed = (state: Partial<ReviewState>) => window.localStorage.setItem(STORAGE_KEY, serialize({ ...initialState(), ...state }));
const firstDone = (): Partial<ReviewState> => ({
  firstReviewDone: true,
  ratings: Object.fromEntries(FIRST_IDS.map((id) => [id, "worth-it" as const])),
  review: { ids: FIRST_IDS, kind: "first", cursor: 5, rated: FIRST_IDS },
});
const saved = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as ReviewState;
const currentStore = () =>
  screen.getByRole("group", { name: /Right arrow/ }).getAttribute("aria-label")!.split(",")[0];
const ready = () => screen.findByRole("heading", { name: "Would you buy it again?" });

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
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
  document.querySelector("[data-ending-announcer]")?.remove();
});

describe("the First review", () => {
  it("goes 4.2, then the review, then 4.6 over the Dashboard, then the Dashboard", async () => {
    storeFetch(ALL);
    const user = userEvent.setup();
    render(<App />);
    expect(await screen.findByTestId("setup-screen-4.2")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Start my review" }));
    await ready();
    for (let i = 0; i < 5; i++) await user.click(screen.getByRole("button", { name: "Worth it" }));
    expect(await screen.findByTestId("review-ending")).toHaveAttribute("data-step", "first");
    expect(screen.queryByTestId("review-screen")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.queryByTestId("review-ending")).toBeNull();
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(saved().firstReviewDone).toBe(true);
  });

  it("Back from card one returns to 4.2, and Start picks the purchases again", async () => {
    storeFetch(ALL);
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Start my review" }));
    await ready();
    expect(currentStore()).toBe("Cafe One");
    await user.click(screen.getByRole("button", { name: "Back to last week" }));
    expect(await screen.findByTestId("setup-screen-4.2")).toBeInTheDocument();
    expect(screen.queryByTestId("review-screen")).toBeNull();
    expect(saved().review).toBeNull();
    await user.click(screen.getByRole("button", { name: "Start my review" }));
    await ready();
    expect(currentStore()).toBe("Cafe One");
    expect(saved().review?.ids).toEqual(FIRST_IDS);
  });
});

describe("a Later review", () => {
  it("changes month with no extra screen, then Done runs 6.4, 6.5, 6.6 and lands on the Dashboard", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const settle = () => act(async () => void (await vi.advanceTimersByTimeAsync(50)));
    const advance = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
    storeFetch(ALL);
    seed(firstDone());
    render(<App />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: /^Keep rating/ }));
    expect(screen.getByTestId("review-screen")).toBeInTheDocument();
    expect(screen.getByText("December · 1 of 4")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Worth it" }));
    fireEvent.click(screen.getByRole("button", { name: "Not worth it" }));
    // The third purchase is from November: the line changes, and nothing else appears.
    expect(screen.getByText("November · 3 of 4")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByTestId("review-screen")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByTestId("review-ending")).toHaveAttribute("data-step", "count");
    await advance(2200);
    await advance(200);
    expect(screen.getByTestId("review-ending")).toHaveAttribute("data-step", "worth");
    await advance(2400);
    await advance(200);
    expect(screen.getByTestId("review-ending")).toHaveAttribute("data-step", "stats");
    await advance(3800);
    await advance(1100);
    expect(screen.queryByTestId("review-ending")).toBeNull();
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(Object.keys(saved().ratings)).toHaveLength(7);
  });

  it("Done with nothing rated throws the Review away and plays no ending", async () => {
    storeFetch(ALL);
    seed(firstDone());
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: /^Keep rating/ }));
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.queryByTestId("review-ending")).toBeNull();
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(saved().review?.kind).not.toBe("later");
    expect(Object.keys(saved().ratings)).toHaveLength(5);
  });

  it("Back on the first card goes to the Dashboard, and Keep rating is still enabled", async () => {
    storeFetch(ALL);
    seed(firstDone());
    const user = userEvent.setup();
    render(<App />);
    await user.click(await screen.findByRole("button", { name: /^Keep rating/ }));
    await user.click(screen.getByRole("button", { name: "Back to dashboard" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Keep rating/ })).toBeEnabled();
  });

  it("with nothing eligible, the Banner is not shown", async () => {
    storeFetch(FIRST);
    seed(firstDone());
    render(<App />);
    expect(await screen.findByTestId("dashboard")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Keep rating/ })).toBeNull();
  });
});

describe("reopening", () => {
  it("returns to the same purchase after closing during the First review", async () => {
    storeFetch(ALL);
    const user = userEvent.setup();
    const first = render(<App />);
    await user.click(await screen.findByRole("button", { name: "Start my review" }));
    await ready();
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    await user.click(screen.getByRole("button", { name: "Not worth it" }));
    expect(currentStore()).toBe("Shop Three");
    first.unmount();
    render(<App />);
    await ready();
    expect(currentStore()).toBe("Shop Three");
    expect(screen.getByText("3 of 5")).toBeInTheDocument();
  });

  it("returns to the same purchase after closing during a Later review", async () => {
    storeFetch(ALL);
    seed(firstDone());
    const user = userEvent.setup();
    const first = render(<App />);
    await user.click(await screen.findByRole("button", { name: /^Keep rating/ }));
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    expect(currentStore()).toBe("Diner Seven");
    first.unmount();
    render(<App />);
    await ready();
    expect(currentStore()).toBe("Diner Seven");
    expect(screen.getByText("December · 2 of 4")).toBeInTheDocument();
  });

  it("returns to the Dashboard with no replay after closing during an ending", async () => {
    storeFetch(ALL);
    const user = userEvent.setup();
    const first = render(<App />);
    await user.click(await screen.findByRole("button", { name: "Start my review" }));
    await ready();
    for (let i = 0; i < 5; i++) await user.click(screen.getByRole("button", { name: "Worth it" }));
    expect(await screen.findByTestId("review-ending")).toBeInTheDocument();
    first.unmount();
    document.querySelector("[data-ending-announcer]")?.remove();
    render(<App />);
    expect(await screen.findByTestId("dashboard")).toBeInTheDocument();
    expect(screen.queryByTestId("review-ending")).toBeNull();
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!)).not.toHaveProperty("ending");
  });
});

describe("loading and failure", () => {
  const midReview = (): Partial<ReviewState> => ({
    ratings: { f1: "worth-it", f2: "not-worth-it" },
    review: { ids: FIRST_IDS, kind: "first", cursor: 2, rated: ["f1", "f2"] },
  });

  it("a reopened Review shows 'Getting your purchases' while they load", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    seed(midReview());
    render(<App />);
    expect(screen.getByText("Getting your purchases")).toBeInTheDocument();
    expect(screen.queryByTestId("review-screen")).toBeNull();
  });

  it("a failure shows the message and leaves the ratings as they were", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500, json: async () => ({}) }));
    seed(midReview());
    const before = window.localStorage.getItem(STORAGE_KEY);
    render(<App />);
    expect(await screen.findByText("We couldn't load your purchases. Your ratings are safe.")).toBeInTheDocument();
    expect(screen.queryByTestId("review-screen")).toBeNull();
    expect(saved().ratings).toEqual({ f1: "worth-it", f2: "not-worth-it" });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe(before);
  });
});

describe("the Dashboard under an ending", () => {
  const lastCard = (): Partial<ReviewState> => ({
    ratings: { f1: "worth-it", f2: "worth-it", f3: "worth-it", f4: "not-worth-it" },
    review: { ids: FIRST_IDS, kind: "first", cursor: 4, rated: ["f1", "f2", "f3", "f4"] },
  });

  it("has the landing point, shows the new totals, is inert and hidden while the ending plays, and is live after", async () => {
    // The page is scrolled down when the last rating is made.
    let scrollY = 500;
    const scrollTo = vi.fn(() => {
      scrollY = 0;
    });
    vi.stubGlobal("scrollTo", scrollTo);
    Object.defineProperty(window, "scrollY", { configurable: true, get: () => scrollY });
    storeFetch(ALL);
    seed(lastCard());
    const user = userEvent.setup();
    render(<App />);
    await ready();
    expect(currentStore()).toBe("Club Five");
    fireEvent.click(screen.getByRole("button", { name: "Worth it" }));

    // Scrolled to the top before anything else happens.
    expect(screen.getByTestId("review-ending")).toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(scrollY).toBe(0);

    const dashboard = screen.getByTestId("dashboard");
    const host = dashboard.parentElement as HTMLElement & { inert: boolean };
    expect(host.inert).toBe(true);
    expect(host).toHaveAttribute("aria-hidden", "true");
    expect(dashboard.querySelectorAll("[data-ending-target]")).toHaveLength(1);
    // The Dashboard already shows the new ratings: five rated, so the rate and the money are there.
    expect(within(dashboard).getByText(/worth-it rate/)).toBeInTheDocument();
    expect(within(dashboard).getAllByText("$110.00").length).toBeGreaterThan(0);

    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(host.inert).toBe(false);
    expect(host).not.toHaveAttribute("aria-hidden");
    expect(document.activeElement).toBe(within(dashboard).getByRole("heading", { level: 1 }));
    await user.click(screen.getByRole("button", { name: /^Keep rating/ }));
    expect(screen.getByTestId("review-screen")).toBeInTheDocument();
    Reflect.deleteProperty(window, "scrollY");
  });
});
