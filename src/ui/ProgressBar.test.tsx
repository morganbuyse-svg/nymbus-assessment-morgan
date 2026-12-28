import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ProgressBar } from "./ProgressBar";
const done = (c: HTMLElement) => c.querySelectorAll(".progress-bar__step--done").length;
describe("ProgressBar", () => {
  it("draws one bar per step, finished and current in ink, and speaks Step N of M", () => {
    const { container } = render(<ProgressBar steps={3} current={2} />);
    expect(container.querySelectorAll(".progress-bar__step")).toHaveLength(3);
    expect(done(container)).toBe(2);
    expect(screen.getByLabelText("Step 2 of 3")).toBeInTheDocument();
  });
  it("clamps current to the last step", () => {
    const { container } = render(<ProgressBar steps={3} current={9} />);
    expect(done(container)).toBe(3);
    expect(screen.getByLabelText("Step 3 of 3")).toBeInTheDocument();
  });
  it("continuous is a progressbar with value attributes and spoken text", () => {
    render(<ProgressBar steps="continuous" current={40} label="8 reviewed" />);
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuemin", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "100");
    expect(bar).toHaveAttribute("aria-valuenow", "40");
    expect(bar).toHaveAttribute("aria-valuetext", "8 reviewed");
  });
  it("draws half of the current step with currentFill", () => {
    const { container } = render(<ProgressBar steps={3} current={2} currentFill={0.5} />);
    const fills = [...container.querySelectorAll<HTMLElement>(".progress-bar__step-fill")].map((f) => f.style.transform);
    expect(fills).toEqual(["scaleX(1)", "scaleX(0.5)", "scaleX(0)"]);
    expect(done(container)).toBe(1);
  });
  it("leaves a setup bar unchanged when currentFill is not passed", () => {
    const { container } = render(<ProgressBar steps={3} current={2} />);
    const fills = [...container.querySelectorAll<HTMLElement>(".progress-bar__step-fill")].map((f) => f.style.transform);
    expect(fills).toEqual(["scaleX(1)", "scaleX(1)", "scaleX(0)"]);
    expect(done(container)).toBe(2);
  });
  it("continuous speaks the passed words", () => {
    render(<ProgressBar steps="continuous" current={12} label="2 of 17 reviewed" />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "2 of 17 reviewed");
  });
});
