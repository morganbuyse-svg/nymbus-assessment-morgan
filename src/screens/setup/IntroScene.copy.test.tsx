import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IntroScreenId } from "../../setup/introReducer";
import { emptySetup } from "../../setup/record";
import { IntroScene, IntroScreen } from "./IntroScene";
import { INTRO_COPY } from "./introCopy";
import { SETUP_SCREENS } from "./registry";
import { SETUP_SCREEN_IDS, type SetupScreenProps } from "./types";

const IDS: IntroScreenId[] = ["1.1", "1.2", "1.3"];

function renderScreen(id: IntroScreenId) {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
  const props = {
    record: emptySetup(),
    updateRecord: vi.fn(),
    navigate: vi.fn(),
  } as unknown as SetupScreenProps;
  return render(<IntroScene {...props} initialScreen={id} />);
}
afterEach(() => { vi.unstubAllGlobals(); });

describe("Intro words, buttons and registry (Requirements 1.1 to 1.4, 5.3)", () => {
  it("INTRO_COPY matches the words in the requirements, with typographic apostrophes", () => {
    expect(INTRO_COPY["1.1"]).toEqual({
      heading: "There’s so much in the world. What matters is what’s worth it to you.",
      button: "Get started",
      backLabel: null,
    });
    expect(INTRO_COPY["1.2"]).toEqual({
      heading: "Sort last week’s purchases by what was worth it to you.",
      button: "Show me how",
      backLabel: "Back to welcome",
    });
    expect(INTRO_COPY["1.3"]).toEqual({
      heading: "Knowing what you value can change how you spend and live.",
      button: "Let’s go",
      backLabel: "Back to intro",
    });
    for (const id of IDS) {
      const { heading, button } = INTRO_COPY[id];
      expect(`${heading}${button}`).not.toContain("'");
    }
  });

  it.each(IDS)("screen %s shows its heading, main button and Back label", (id) => {
    const { container } = renderScreen(id);
    const copy = INTRO_COPY[id];
    // textContent is compared exactly, so a straight apostrophe would fail.
    expect(screen.getByRole("heading").textContent).toBe(copy.heading);
    expect(screen.getByRole("button", { name: copy.button })).toBeInTheDocument();
    if (copy.backLabel) {
      expect(screen.getByRole("button", { name: copy.backLabel })).toBeInTheDocument();
    } else {
      expect(screen.queryByRole("button", { name: /^back/i })).toBeNull();
    }
    expect(screen.getByRole("button", { name: "Skip" })).toBeInTheDocument();
    expect(container.textContent).not.toContain("'");
  });

  it("each forward button shows the next screen, and Back labels name where they go", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {},
    }));
    const props = { record: emptySetup(), updateRecord: vi.fn(), navigate: vi.fn() } as unknown as SetupScreenProps;
    render(<IntroScreen {...props} />);
    vi.spyOn(Date, "now").mockReturnValue(1000);
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY["1.2"].heading);
    expect(screen.getByRole("button", { name: "Back to welcome" })).toBeInTheDocument();
    vi.spyOn(Date, "now").mockReturnValue(2000);
    fireEvent.click(screen.getByRole("button", { name: "Show me how" }));
    expect(screen.getByRole("heading")).toHaveTextContent(INTRO_COPY["1.3"].heading);
    expect(within(document.body).getByRole("button", { name: "Back to intro" })).toBeInTheDocument();
    vi.restoreAllMocks();
  });

  it("the registry has exactly three intro ids, and no screen 03 or old 01 to 04", () => {
    const introIds = Object.entries(SETUP_SCREENS)
      .filter(([, component]) => component === IntroScreen || component.name === "IntroAtWhy")
      .map(([id]) => id)
      .sort();
    expect(introIds).toEqual(["1.1", "1.2", "1.3"]);
    for (const old of ["01", "02", "03", "04"]) {
      expect(Object.keys(SETUP_SCREENS)).not.toContain(old);
      expect(SETUP_SCREEN_IDS as readonly string[]).not.toContain(old);
    }
    expect(SETUP_SCREEN_IDS.filter((id) => id.startsWith("1."))).toEqual(["1.1", "1.2", "1.3"]);
  });
});
