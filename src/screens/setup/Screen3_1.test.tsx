import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initialImportState } from "../../setup/importMachine";
import { noSourceNotice } from "../../setup/noSource";
import { emptySetup } from "../../setup/record";
import { CARD_DELAYS, POINT_DELAYS } from "./ConnectPicture";
import { NO_BANK_NOTICE, Screen3_1 } from "./Screen3_1";
import type { SetupScreenProps } from "./types";

function setup(over: Partial<SetupScreenProps> = {}) {
  const props: SetupScreenProps = {
    record: emptySetup(),
    updateRecord: vi.fn(),
    navigate: vi.fn(),
    importState: initialImportState,
    dispatchImport: vi.fn(),
    bankAvailable: true,
    notice: null,
    startFirstReview: vi.fn(),
    ...over,
  };
  const view = render(<Screen3_1 {...props} />);
  return { props, ...view };
}
const reduceMotion = (on: boolean) =>
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: on && q.includes("reduce"),
    media: q,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
afterEach(() => vi.unstubAllGlobals());

describe("Screen 3.1", () => {
  it("shows the heading, text, progress and the three points as a list", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Connect with Plaid" })).toBeInTheDocument();
    expect(
      screen.getByText("See what you bought and decide what was worth it. Plaid links your bank securely, and we never see your login."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Step 3 of 3")).toBeInTheDocument();
    expect(screen.getByText("3 of 3")).toBeInTheDocument();
    expect(screen.queryByText("Step 3 of 3")).toBeNull();
    const list = screen.getByRole("list", { name: "How your data is protected" });
    expect([...list.querySelectorAll("li")].map((l) => l.textContent)).toEqual([
      "Read-only",
      "Masked accounts",
      "Disconnect anytime",
    ]);
  });
  it("puts the heading above the picture, and moves focus to it", () => {
    const { container } = setup();
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1).toHaveFocus();
    const picture = container.querySelector('[data-part="connect-picture"]')!;
    expect(h1.compareDocumentPosition(picture) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
  it("goes back to 2.2 with the label 'Back to step 2'", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Back to step 2" }));
    expect(props.navigate).toHaveBeenCalledWith("2.2");
  });
  it("starts the bank and sample imports", () => {
    const { props } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Choose my bank" }));
    expect(props.dispatchImport).toHaveBeenCalledWith({ t: "choose-bank" });
    fireEvent.click(screen.getByRole("button", { name: "Try sample data" }));
    expect(props.dispatchImport).toHaveBeenCalledWith({ t: "choose-sample" });
  });
  it("with no bank offered, shows the notice and focuses sample data", () => {
    const { props } = setup({ bankAvailable: false });
    fireEvent.click(screen.getByRole("button", { name: "Choose my bank" }));
    expect(screen.getByText(NO_BANK_NOTICE)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try sample data" })).toHaveFocus();
    expect(props.dispatchImport).not.toHaveBeenCalled();
  });
  it("shows the restart notice with the new words, and hides sample data when told to", () => {
    const notice = noSourceNotice({ reviewStarted: true, bankAvailable: true });
    setup({ notice });
    expect(
      screen.getByText("Your bank connection ended, so you'll need to connect and rate again. Your picks are safe."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Choose my bank" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Try sample data" })).toBeNull();
  });
  it("loads no Plaid script and has no login field before 'Choose my bank'", () => {
    const { container } = setup();
    expect(document.querySelector('script[src*="plaid"]')).toBeNull();
    expect(container.querySelector("input, form")).toBeNull();
  });
  it("streams the four cards first, then pops in the three points, in the delays of animations.md", () => {
    reduceMotion(false);
    const { container } = setup();
    const cards = [...container.querySelectorAll<SVGGElement>("[data-card]")];
    const points = [...container.querySelectorAll<HTMLElement>(".connect-point")];
    expect(cards).toHaveLength(4);
    const delays = (els: Element[]) => els.map((e) => Number(/\s([\d.]+)s backwards/.exec((e as HTMLElement).style.animation)?.[1]));
    expect(cards.map((c) => c.style.animation.split(" ")[0])).toEqual(Array(4).fill("card-from-bank"));
    expect(points.map((p) => p.style.animation.split(" ")[0])).toEqual(Array(3).fill("shape-pop-in"));
    expect(delays(cards).sort()).toEqual([...CARD_DELAYS].sort());
    expect(delays(points)).toEqual([...POINT_DELAYS]);
    expect(Math.max(...delays(cards))).toBeLessThan(Math.min(...delays(points)));
  });
  it("under reduced motion shows the finished picture and the three points with no animation", () => {
    reduceMotion(true);
    const { container } = setup();
    for (const el of container.querySelectorAll<HTMLElement | SVGElement>("[data-card], .connect-point")) {
      expect((el as HTMLElement).style.animation).toBe("");
    }
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(container.querySelectorAll("[data-card]")).toHaveLength(4);
  });
});
