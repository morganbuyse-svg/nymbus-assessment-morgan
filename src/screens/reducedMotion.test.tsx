import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { initialState } from "../domain/storage";
import type { Action, Purchase, Rating, ReviewState } from "../domain/types";
import { Dashboard } from "./Dashboard";
import { NiceJobScreen } from "./NiceJobScreen";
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

  it("nice job: finished picture, no motion-once, confetti at rest, text visible", () => {
    const list = [mk("a"), mk("b", 1), mk("c", 2)];
    const state: ReviewState = {
      ...initialState(),
      ratings: { a: "worth-it", b: "worth-it", c: "worth-it" },
      review: { ids: ["a", "b", "c"], kind: "first", cursor: 3, rated: ["a", "b", "c"] },
      niceJobPending: true,
    };
    const { container } = render(<NiceJobScreen state={state} dispatch={vi.fn()} purchases={list} />);
    expect(container.querySelector(".motion-once")).toBeNull();
    expect(container.querySelector(".badge-turn")).toBeNull();
    expect(screen.getByTestId("nice-job-confetti").children.length).toBeGreaterThan(0);
    expect(screen.getByText("purchases worth it to you")).toBeVisible();
  });

  it("dashboard: knob sits at the rate by inline transform, total and bars are present", () => {
    const list = Array.from({ length: 7 }, (_, i) => mk(`p${i}`, i));
    const ratings: Rating[] = ["worth-it", "worth-it", "not-worth-it", "worth-it", "not-worth-it"];
    const ids = list.slice(0, 5).map((p) => p.id);
    const state: ReviewState = {
      ...initialState(), firstReviewDone: true,
      ratings: Object.fromEntries(ids.map((id, i) => [id, ratings[i]])),
      review: { ids, kind: "first", cursor: 5, rated: ids },
    };
    const { container } = render(<Dashboard state={state} dispatch={vi.fn<(a: Action) => void>()} purchases={list} />);
    const knob = container.querySelector(".gauge__knob") as HTMLElement;
    expect(knob.style.transform).toMatch(/^rotate\(\d+(\.\d+)?deg\)$/);
    expect(container.querySelector(".dashboard__total")).not.toBeNull();
    expect(container.querySelectorAll(".dashboard__bar-fill").length).toBeGreaterThan(0);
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
