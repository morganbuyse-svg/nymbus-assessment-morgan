import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialState } from "../domain/storage";
import type { Action, Purchase, Rating, ReviewState } from "../domain/types";
import { ReviewEnding } from "./ReviewEnding";
import { ReviewScreen } from "./ReviewScreen";

const mk = (id: string, i = 0): Purchase => ({
  id, store: `Store ${id}`, amount: 10 + i, date: "2026-12-20", category: i % 2 ? "coffee" : "dining",
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});

beforeEach(() => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("reduce"), media: query,
    addEventListener: () => {}, removeEventListener: () => {},
    addListener: () => {}, removeListener: () => {}, onchange: null, dispatchEvent: () => false,
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe("reduced motion: finished states show (5.7, 8.11, 11.5)", () => {
  it("review: leave out replaces the card at once, with no leaving copy, clippings or pop-in", () => {
    const list = [mk("a"), mk("b", 1)];
    const state: ReviewState = { ...initialState(), review: { ids: ["a", "b"], kind: "first", cursor: 0 } };
    const { container } = render(<ReviewScreen state={state} purchases={list} dispatch={vi.fn()} />);
    expect(container.querySelector(".motion-once")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Leave out/ }));
    expect(screen.queryByTestId("review-leaving")).toBeNull();
    expect(screen.queryByTestId("review-clippings")).toBeNull();
    expect(container.querySelector(".motion-once")).toBeNull();
  });

  it("ending: nothing is drawn, the result is announced and the ending ends", () => {
    const list = [mk("a"), mk("b", 1), mk("c", 2)];
    const state: ReviewState = {
      ...initialState(),
      ratings: { a: "worth-it", b: "worth-it", c: "worth-it" },
      review: { ids: ["a", "b", "c"], kind: "first", cursor: 3, rated: ["a", "b", "c"] },
      ending: "first",
    };
    const dispatch = vi.fn<(a: Action) => void>();
    const { container } = render(<ReviewEnding state={state} dispatch={dispatch} purchases={list} />);
    expect(container.querySelector(".motion-once")).toBeNull();
    expect(screen.queryByTestId("review-ending")).toBeNull();
    expect(dispatch).toHaveBeenCalledWith({ type: "endEnding" });
    expect(document.querySelector("[data-ending-announcer]")?.textContent).toMatch(/3/);
  });
});
describe("reduced motion: global CSS guard", () => {
  const root = resolve(__dirname, "..");
  const css = readFileSync(resolve(root, "styles/reduced-motion.css"), "utf8");

  it("turns off animation and transition for everything inside the media query", () => {
    const block = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(block).toMatch(/\*\s*,/);
    expect(block).toMatch(/animation:\s*none/);
    expect(block).toMatch(/transition:\s*none/);
  });

  it("is imported by main.tsx after App", () => {
    const main = readFileSync(resolve(root, "main.tsx"), "utf8");
    const app = main.indexOf('from "./App"');
    const guard = main.indexOf('"./styles/reduced-motion.css"');
    expect(app).toBeGreaterThan(-1);
    expect(guard).toBeGreaterThan(app);
  });
});
