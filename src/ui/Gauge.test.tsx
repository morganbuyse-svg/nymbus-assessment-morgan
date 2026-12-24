import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { computeStats } from "../domain/stats";
import type { Purchase, Rating } from "../domain/types";
import { Gauge } from "./Gauge";
import { gaugePiece } from "./gaugePiece";

const mk = (id: string, store: string, amount: number): Purchase => ({
  id, store, amount, date: "2026-12-20", category: "dining",
  isRefund: false, needsCategory: false, pending: false, account: "••42",
});
const list = [mk("a", "Field Study Coats", 248), mk("b", "Corner Espresso", 100), mk("c", "Ride Co", 40)];
const ratings: Record<string, Rating> = { a: "not-worth-it", b: "worth-it", c: "worth-it" };
const stats = computeStats(list, ratings);
const byId = new Map(list.map((p) => [p.id, p]));
// Gauge order: worth it largest first (b, c), then not worth it (a).

function setup(selectedId: string | null = null) {
  const onSelect = vi.fn();
  render(<Gauge pieces={stats.gauge} rate={stats.rate ?? 0} purchases={byId} selectedId={selectedId} onSelect={onSelect} />);
  return { onSelect, slider: screen.getByRole("slider") };
}

describe("Gauge", () => {
  it("is a slider whose spoken value names store, amount and rating (12.9)", () => {
    const { slider } = setup("a");
    expect(slider).toHaveAttribute("aria-valuetext", "Field Study Coats, $248.00, not worth it");
    expect(slider).toHaveAttribute("aria-valuemax", "3");
    expect(slider).toHaveAttribute("aria-valuenow", "3");
  });

  it("speaks the rate when nothing is selected, and shows it as the h1", () => {
    const { slider } = setup();
    expect(slider).toHaveAttribute("aria-valuetext", `${stats.rate}% worth-it rate`);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(`${stats.rate}% worth-it rate`);
  });

  it("selects with arrow keys, Home and End (12.2)", async () => {
    const user = userEvent.setup();
    const { onSelect, slider } = setup("b");
    slider.focus();
    await user.keyboard("{ArrowRight}");
    expect(onSelect).toHaveBeenLastCalledWith("c");
    await user.keyboard("{ArrowLeft}");
    expect(onSelect).toHaveBeenLastCalledWith("b");
    await user.keyboard("{End}");
    expect(onSelect).toHaveBeenLastCalledWith("a");
    await user.keyboard("{Home}");
    expect(onSelect).toHaveBeenLastCalledWith("b");
  });

  it("starts at the first piece on right arrow and the last on left arrow with no selection", async () => {
    const user = userEvent.setup();
    const { onSelect, slider } = setup();
    slider.focus();
    await user.keyboard("{ArrowRight}");
    expect(onSelect).toHaveBeenLastCalledWith("b");
    await user.keyboard("{ArrowLeft}");
    expect(onSelect).toHaveBeenLastCalledWith("a");
  });

  it("selects the piece under a tap on the ring (12.2)", () => {
    const { onSelect, slider } = setup();
    slider.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 172, right: 300, bottom: 172, x: 0, y: 0, toJSON: () => ({}) });
    // Far left of the ring is the start of the arc: the first piece.
    fireEvent.pointerDown(slider, { clientX: 30, clientY: 150, pointerId: 1 });
    expect(onSelect).toHaveBeenCalledWith("b");
    // Far right is the end of the arc: the last piece.
    fireEvent.pointerMove(slider, { clientX: 270, clientY: 150, pointerId: 1 });
    expect(onSelect).toHaveBeenLastCalledWith("a");
  });

  it("fades the other pieces and thickens the selected one (12.6)", () => {
    setup("b");
    const paths = document.querySelectorAll<SVGPathElement>(".gauge__piece path");
    const opacities = Array.from(paths).map((p) => p.getAttribute("opacity"));
    expect(opacities).toEqual(["1", "0.35", "0.35"]);
    // The selected piece is drawn from the 46px-thick shape (radii 96 to 142), the others from 36px.
    const first = stats.gauge[0];
    expect(paths[0].getAttribute("d")).toBe(gaugePiece(first.start, first.end, true).d);
    expect(paths[1].getAttribute("d")).toBe(gaugePiece(stats.gauge[1].start, stats.gauge[1].end, false).d);
  });
});
