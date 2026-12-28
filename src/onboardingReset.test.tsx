/**
 * "Delete everything" resets the app without reloading the page, so the memory onboarding keeps for the
 * visit has to be cleared by hand (onboarding Requirement 10.8).
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeLauncher } from "../tests/support/fakeLauncher";
import { App } from "./App";
import { DISCRETIONARY } from "./domain/categories";
import { clearArrival, markArrivalFromLaunch, peekArrivalFromLaunch } from "./setup/arrival";
import { SPENDING_TYPES } from "./setup/onboardingPicks";
import { clearSetupMemory, emptySetup, saveSetup } from "./setup/record";
import { clearVisitPicks, getVisitPicks, setVisitPicks } from "./setup/visitPicks";
const mk = (id: string, amount: number, category: string, day: string) => ({
  id, store: `Store ${id}`, amount, date: `2026-01-${day}`, category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const purchases = [mk("a", 10, "coffee", "09"), mk("b", 20, "dining", "08")];
const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body });
beforeEach(() => {
  window.localStorage.clear();
  clearSetupMemory();
  clearVisitPicks();
  clearArrival();
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
  saveSetup({
    ...emptySetup(), introDone: true, values: ["home"], spendingTypes: [...DISCRETIONARY],
    source: "sample", importDone: true, lastWeekCount: 2,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url === "/api/start-over") return json({ ok: true });
      if (url === "/api/config") return json({ bankAvailable: false });
      return json({ purchases });
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
  clearVisitPicks();
  clearArrival();
});
describe("Delete everything and onboarding memory (Requirement 10.8)", () => {
  it("clears the held picks and the arrival flag, and 2.1 then shows the defaults with no opening motion", async () => {
    setVisitPicks("2.1", ["pets"]);
    markArrivalFromLaunch();
    const user = userEvent.setup();
    const { container } = render(<App firstReviewOpen launcher={new FakeLauncher()} />);
    await screen.findByRole("heading", { name: "Would you buy it again?" });
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    await user.click(screen.getByRole("button", { name: "Worth it" }));
    await user.click(await screen.findByRole("button", { name: "See my dashboard" }));
    expect(getVisitPicks("2.1")).toEqual(["pets"]);
    expect(peekArrivalFromLaunch()).toBe(true);
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await user.click(screen.getByRole("button", { name: "Start over" }));
    await user.click(screen.getByRole("button", { name: "Yes, delete my data" }));
    expect(await screen.findByTestId("setup-screen-1.1")).toBeInTheDocument();
    expect(getVisitPicks("2.1")).toBeUndefined();
    expect(peekArrivalFromLaunch()).toBe(false);
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(await screen.findByTestId("setup-screen-2.1")).toBeInTheDocument();
    expect(screen.queryAllByRole("button", { pressed: true }).map((b) => b.textContent)).toEqual(
      SPENDING_TYPES.slice(0, 12).map((t) => t.label),
    );
    expect(container.querySelector(".is-arriving")).toBeNull();
  });
});
