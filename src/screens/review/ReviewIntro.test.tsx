import { fireEvent, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptySetup } from "../../setup/record";
import type { ImportState } from "../../setup/importMachine";
import type { SetupScreenProps } from "../setup/types";
import { ReviewIntro } from "./ReviewIntro";

const importing: ImportState = { tag: "importing", waitingSince: 0, holdUntil: 2500 };

function props(over: Partial<SetupScreenProps> = {}): SetupScreenProps {
  return {
    record: emptySetup(),
    updateRecord: vi.fn(),
    navigate: vi.fn(),
    importState: importing,
    dispatchImport: vi.fn(),
    bankAvailable: false,
    notice: null,
    startFirstReview: vi.fn(),
    ...over,
  };
}
const readyProps = (over: Partial<SetupScreenProps> = {}) =>
  props({ record: { ...emptySetup(), importDone: true, lastWeekCount: 6 }, importState: { tag: "idle" }, firstReviewSize: 5, ...over });

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: reduce && q.includes("reduce"),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}
beforeEach(() => mockReducedMotion(false));
afterEach(() => vi.unstubAllGlobals());

describe("4.1", () => {
  it("shows only the heading, with no visible progress or step text", () => {
    const { container } = render(<ReviewIntro {...props()} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Categorizing your spending");
    expect(screen.getByTestId("setup-screen-4.1")).toBeInTheDocument();
    expect(container.querySelector(".progress-bar")).toBeNull();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByText(/private|connected|collecting|sorting/i)).toBeNull();
  });

  it("keeps a hidden progressbar with three spoken steps", () => {
    const steps: [ImportState, number, string][] = [
      [{ tag: "idle" }, 1, "Connecting your bank"],
      [importing, 2, "Getting your purchases"],
      [{ ...importing, ready: 3 } as ImportState, 3, "Sorting them into types"],
    ];
    for (const [importState, now, words] of steps) {
      const { unmount } = render(<ReviewIntro {...props({ importState })} />);
      const bar = screen.getByRole("progressbar");
      expect(bar).toHaveAttribute("aria-valuemax", "3");
      expect(bar).toHaveAttribute("aria-valuenow", String(now));
      expect(bar).toHaveAttribute("aria-valuetext", words);
      unmount();
    }
  });

  it("has only a pause button, and pausing changes the record but never the import", () => {
    const p = props();
    render(<ReviewIntro {...p} />);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Pause background motion" }));
    expect(p.updateRecord).toHaveBeenCalledTimes(1);
    expect(p.dispatchImport).not.toHaveBeenCalled();
  });

  it("drops cards and circles six shapes around a badge that holds a lock", () => {
    const { container } = render(<ReviewIntro {...props()} />);
    expect(container.querySelectorAll(".sort-card")).toHaveLength(3);
    expect(container.querySelectorAll(".sort-shape")).toHaveLength(6);
    expect(container.querySelector(".sort-lock")).not.toHaveClass("is-sorted");
    expect(container.querySelector('[data-part="white-badge"]')).not.toBeNull();
  });
});

describe("4.1 turning into 4.2", () => {
  it("keeps the same badge node, shuts the lock and stops the cards", () => {
    const { container, rerender } = render(<ReviewIntro {...props()} />);
    const badge = container.querySelector('[data-part="white-badge"]');
    expect(badge).not.toBeNull();
    rerender(<ReviewIntro {...readyProps()} />);
    expect(container.querySelector('[data-part="white-badge"]')).toBe(badge);
    expect(screen.getByTestId("setup-screen-4.2")).toBeInTheDocument();
    expect(container.querySelector(".sort-lock")).toHaveClass("is-sorted");
    expect(container.querySelectorAll(".sort-card")).toHaveLength(0);
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("announces the heading in the live region and does not move focus", () => {
    const { rerender } = render(<ReviewIntro {...props()} />);
    expect(screen.getByTestId("review-intro-live")).toHaveTextContent("");
    rerender(<ReviewIntro {...readyProps()} />);
    expect(screen.getByTestId("review-intro-live")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByTestId("review-intro-live")).toHaveTextContent("6 purchases last week");
    expect(document.body).toHaveFocus();
  });
});

describe("4.2", () => {
  it("has the badge heading, the question, the line and the button", () => {
    const p = readyProps();
    render(<ReviewIntro {...p} />);
    expect(screen.getByRole("heading", { level: 1, name: "6 purchases last week" })).toHaveTextContent("6 purchases last week");
    expect(screen.getByText("Ready for your first review?")).toBeInTheDocument();
    expect(screen.getByText("See five purchases, one at a time, and decide if you\u2019d buy them again.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start my review" }));
    expect(p.startFirstReview).toHaveBeenCalledTimes(1);
  });

  it("words one purchase", () => {
    render(<ReviewIntro {...readyProps({ record: { ...emptySetup(), importDone: true, lastWeekCount: 1 }, firstReviewSize: 1 })} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("1 purchase last week");
    expect(screen.getByText("See one purchase, and decide if you\u2019d buy it again.")).toBeInTheDocument();
  });

  it("words no purchases and offers the dashboard", () => {
    const p = readyProps({ record: { ...emptySetup(), importDone: true, lastWeekCount: 0 }, firstReviewSize: 0 });
    render(<ReviewIntro {...p} />);
    expect(screen.getByText("Nothing to review yet")).toBeInTheDocument();
    expect(screen.getByText("New purchases will show up on your dashboard.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "See my dashboard" }));
    expect(p.startFirstReview).toHaveBeenCalledTimes(1);
  });

  it("shows the last-week number from the record and never reads the browser clock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2031-06-01T12:00:00Z"));
    render(<ReviewIntro {...readyProps({ record: { ...emptySetup(), importDone: true, lastWeekCount: 4 } })} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("4 purchases last week");
    vi.useRealTimers();
    for (const f of ["src/screens/review/ReviewIntro.tsx", "src/setup/reviewIntro.ts"]) {
      expect(readFileSync(f, "utf8")).not.toMatch(/\bDate\b/);
    }
  });
});

describe("reduced motion", () => {
  it("shows the finished 4.1 picture still, with no pause button and no cards", () => {
    mockReducedMotion(true);
    const { container } = render(<ReviewIntro {...props()} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelectorAll(".sort-card")).toHaveLength(0);
    expect(container.querySelectorAll(".sort-shape")).toHaveLength(6);
    expect(container.querySelector(".sort-lock")).not.toBeNull();
    expect(container.querySelector(".motion-once")).toBeNull();
  });

  it("shows the finished 4.2 picture straight away", () => {
    mockReducedMotion(true);
    const { container } = render(<ReviewIntro {...readyProps()} />);
    expect(screen.queryByRole("button", { name: /background motion/i })).toBeNull();
    expect(screen.getByRole("button", { name: "Start my review" })).toBeInTheDocument();
    expect(container.querySelector(".sort-lock")).toBeNull();
    expect(container.querySelector(".motion-once")).toBeNull();
    for (const el of container.querySelectorAll<HTMLElement>("[style]")) expect(el.style.animation).toBe("");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("6 purchases last week");
  });
});

describe("setup ids", () => {
  it("leaves no \"08\" or \"09\" screen id in the app's source", () => {
    const walk = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
    const files = walk("src").filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f));
    const hits = files.filter((f) => /["'`]0[89]["'`]|setup-screen-0[89]/.test(readFileSync(f, "utf8")));
    expect(hits).toEqual([]);
  });
});
