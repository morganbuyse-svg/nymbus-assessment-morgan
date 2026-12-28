import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { INTRO_COPY } from "./introCopy";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";

function mockMotion() {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
}
function Harness() {
  const [record, setRecord] = useState<SetupRecord>(emptySetup());
  const Screen = SETUP_SCREENS["1.1"];
  const props = { record, updateRecord: (u: (r: SetupRecord) => SetupRecord) => setRecord(u), navigate: vi.fn() } as unknown as SetupScreenProps;
  return <Screen {...props} />;
}
let clock = 0;
const tick = () => { clock += 1000; vi.spyOn(Date, "now").mockReturnValue(clock); };
const click = (name: string) => { tick(); fireEvent.click(screen.getByRole("button", { name })); };
const heading = () => screen.getByRole("heading");

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("Intro continuity and Back (3.1, 5.1, 5.2)", () => {
  it("keeps the same ring node on 1.1, 1.2 and 1.3, forward and back", () => {
    mockMotion();
    const { container } = render(<Harness />);
    const ring = container.querySelector(".ring-turn");
    expect(ring).not.toBeNull();
    click("Get started");
    expect(container.querySelector(".ring-turn")).toBe(ring);
    click("Show me how");
    expect(heading()).toHaveTextContent(INTRO_COPY["1.3"].heading);
    expect(container.querySelector(".ring-turn")).toBe(ring);
    click("Back to intro");
    click("Back to welcome");
    expect(heading()).toHaveTextContent(INTRO_COPY["1.1"].heading);
    expect(container.querySelector(".ring-turn")).toBe(ring);
  });

  it("1.1 has no Back button", () => {
    mockMotion();
    render(<Harness />);
    expect(screen.queryByRole("button", { name: /^back/i })).toBeNull();
  });

  it("Back shows the finished picture with no entrance classes", () => {
    mockMotion();
    const { container } = render(<Harness />);
    // On first arrival the entrance runs.
    expect(container.querySelector(".motion-once")).not.toBeNull();
    click("Get started");
    click("Show me how");
    click("Back to intro");
    expect(heading()).toHaveTextContent(INTRO_COPY["1.2"].heading);
    expect(container.querySelector(".is-still")).not.toBeNull();
    expect(container.querySelector(".motion-once")).toBeNull();
    click("Back to welcome");
    expect(heading()).toHaveTextContent(INTRO_COPY["1.1"].heading);
    expect(container.querySelector(".is-still")).not.toBeNull();
    expect(container.querySelector(".motion-once")).toBeNull();
  });
});
