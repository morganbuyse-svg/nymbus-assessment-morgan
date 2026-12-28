import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useReducer, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { createReviewReducer } from "../domain/reducer";
import { DISCRETIONARY } from "../domain/categories";
import { initialState } from "../domain/storage";
import type { Action, Purchase, ReviewState } from "../domain/types";
import { ReviewScreen } from "../screens/ReviewScreen";
import { clearSetupMemory, emptySetup, saveSetup } from "../setup/record";
import { Sheet } from "../ui/Sheet";
import { Switch } from "../ui/Switch";

const mk = (id: string, store: string, category: string, amount: number): Purchase => ({
  id, store, amount, date: "2026-12-21", category,
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const purchases = [mk("a", "Corner Espresso", "coffee", 4.5), mk("b", "Pizza Place", "dining", 23.1), mk("c", "Shoe Shop", "shopping", 80)];
const ids = purchases.map((p) => p.id);
const later: ReviewState = { ...initialState(), review: { ids, kind: "later", cursor: 0 } };

function Harness({ spy, extra }: { spy: (a: Action) => void; extra?: React.ReactNode }) {
  const [state, dispatch] = useReducer(createReviewReducer(purchases), later);
  return (
    <>
      {extra}
      <ReviewScreen state={state} purchases={purchases} dispatch={(a) => { spy(a); dispatch(a); }} />
    </>
  );
}
const key = (el: Element, k: string, init: KeyboardEventInit = {}) =>
  act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init })));
const rated = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.map(([a]) => a).filter((a: Action) => a.type === "rate");

describe("swipe parity on the review screen (9.1)", () => {
  const PAIRS = [
    ["ArrowRight", "Worth it", "worth-it"],
    ["ArrowLeft", "Not worth it", "not-worth-it"],
    ["ArrowDown", "Leave out", "left-out"],
  ] as const;

  it.each(PAIRS)("%s and the %s button send the same rating", async (k, name, rating) => {
    const viaKey = vi.fn();
    const a = render(<Harness spy={viaKey} />);
    key(document.body, k);
    a.unmount();
    const viaButton = vi.fn();
    render(<Harness spy={viaButton} />);
    await userEvent.click(screen.getByRole("button", { name }));
    expect(rated(viaKey)).toEqual([{ type: "rate", rating }]);
    expect(rated(viaButton)).toEqual(rated(viaKey));
  });

  it("taking back a rating has a button, and Back has a button", async () => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    await userEvent.click(screen.getByRole("button", { name: "Worth it" }));
    await userEvent.click(screen.getByRole("button", { name: "Back to the last purchase" }));
    expect(spy.mock.calls.map(([x]) => x.type)).toEqual(["rate", "back"]);
    await userEvent.click(screen.getByRole("button", { name: "Back to dashboard" }));
    expect(spy.mock.calls.map(([x]) => x.type)).toContain("back");
  });

  it("the card group names its keys, and the buttons are native buttons reachable by Tab", async () => {
    render(<Harness spy={vi.fn()} />);
    const card = screen.getByRole("group", { name: /Corner Espresso/ });
    expect(card.getAttribute("aria-label")).toMatch(/Right arrow/);
    for (const name of ["Not worth it", "Leave out", "Worth it"]) {
      expect(screen.getByRole("button", { name }).tagName).toBe("BUTTON");
    }
  });
});

describe("arrow keys on unrelated controls, fields and dialogs (9.2, 9.3)", () => {
  it("act from the page body and from the card", () => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    key(document.body, "ArrowRight");
    key(screen.getByRole("group", { name: /Pizza Place/ }), "ArrowLeft");
    expect(rated(spy).map((a) => a.rating)).toEqual(["worth-it", "not-worth-it"]);
  });

  it.each([
    ["button", <button key="x" type="button" data-testid="t">x</button>],
    ["link", <a key="x" href="#x" data-testid="t">x</a>],
    ["select", <select key="x" data-testid="t"><option>1</option></select>],
    ["text field", <input key="x" data-testid="t" />],
    ["textarea", <textarea key="x" data-testid="t" />],
    ["dialog", <div key="x" role="dialog" aria-label="d"><span tabIndex={0} data-testid="t">x</span></div>],
  ])("ignore the rating keys from a %s", (_n, el) => {
    const spy = vi.fn();
    render(<Harness spy={spy} extra={el} />);
    const target = screen.getByTestId("t");
    target.focus();
    for (const k of ["ArrowRight", "ArrowLeft", "ArrowDown"]) key(target, k);
    expect(rated(spy)).toEqual([]);
  });

  it("ignore the keys when a modifier is held", () => {
    const spy = vi.fn();
    render(<Harness spy={spy} />);
    key(document.body, "ArrowRight", { ctrlKey: true });
    key(document.body, "ArrowRight", { metaKey: true });
    key(document.body, "ArrowRight", { altKey: true });
    expect(rated(spy)).toEqual([]);
  });
});

describe("keyboard use of controls", () => {
  it("the Switch moves with arrow keys and keeps one tab stop", async () => {
    function Host() {
      const [v, setV] = useState("a");
      return <Switch label="View" options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} value={v} onChange={setV} />;
    }
    render(<Host />);
    const radios = screen.getAllByRole("radio");
    radios[0].focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(radios[1]).toHaveAttribute("aria-checked", "true");
    expect(radios[1]).toHaveFocus();
    expect(radios[0]).toHaveAttribute("tabindex", "-1");
  });

  it("Enter and Space activate a button", async () => {
    const onClick = vi.fn();
    render(<button type="button" onClick={onClick}>Go</button>);
    screen.getByRole("button", { name: "Go" }).focus();
    await userEvent.keyboard("{Enter} ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });
});

describe("focus on open and on return (7.3, 7.4)", () => {
  it("the review screen puts focus on the current card, then the next one", async () => {
    render(<Harness spy={vi.fn()} />);
    expect(screen.getByRole("group", { name: /Corner Espresso/ })).toHaveFocus();
    await userEvent.click(screen.getByRole("button", { name: "Worth it" }));
    expect(screen.getByRole("group", { name: /Pizza Place/ })).toHaveFocus();
  });

  it("a sheet takes focus on open and gives it back to the opener on close", async () => {
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>Open</button>
          {open && <Sheet title="Things" onClose={() => setOpen(false)}><button type="button">Inside</button></Sheet>}
        </>
      );
    }
    render(<Host />);
    const opener = screen.getByRole("button", { name: "Open" });
    await userEvent.click(opener);
    expect(within(screen.getByRole("dialog", { name: "Things" })).getByRole("button", { name: "Close" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(opener).toHaveFocus();
  });
});

describe("live-region announcements (7.6)", () => {
  it("announce a rating and an undo in a polite region without changing screen", async () => {
    render(<Harness spy={vi.fn()} />);
    const live = screen.getByTestId("review-live-region");
    expect(live).toHaveAttribute("aria-live", "polite");
    await userEvent.click(screen.getByRole("button", { name: "Worth it" }));
    expect(live).toHaveTextContent("Corner Espresso, worth it");
    key(document.body, "ArrowDown");
    expect(live).toHaveTextContent("Pizza Place, left out");
    await userEvent.click(screen.getByRole("button", { name: "Back to the last purchase" }));
    expect(live).toHaveTextContent("Pizza Place, rating undone");
  });
});

describe("Back from the first later card (7.4)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearSetupMemory();
    saveSetup({ ...emptySetup(), introDone: true, values: ["a"], spendingTypes: [...DISCRETIONARY], source: "sample", importDone: true, lastWeekCount: 5 });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it("throws the review away and lands on the dashboard with Keep rating still enabled", async () => {
    const cats = Array.from(DISCRETIONARY);
    const list = ["a", "b", "c", "d", "e", "f", "g"].map((id, i) => mk(id, `Store ${id}`, cats[i % cats.length], 10 + i));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ purchases: list }) }));
    const user = userEvent.setup();
    render(<App firstReviewOpen />);
    await screen.findByRole("heading", { name: "Would you buy it again?" });
    for (let i = 0; i < 5; i++) await user.click(screen.getByRole("button", { name: "Worth it" }));
    await user.click(await screen.findByRole("button", { name: "Skip" }));
    const opener = screen.getByRole("button", { name: /^Keep rating/ });
    await user.click(opener);
    await user.click(await screen.findByRole("button", { name: "Back to dashboard" }));
    expect(screen.getByTestId("dashboard")).toBeInTheDocument();
    // Back from the first later card throws the review away; the button stays and is not disabled.
    expect(screen.getByRole("button", { name: /^Keep rating/ })).toBeEnabled();
  });
});
void fireEvent;
