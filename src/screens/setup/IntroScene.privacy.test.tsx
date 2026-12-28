import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { initialState } from "../../domain/storage";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { startScreen } from "../../setup/route";
import { INTRO_COPY } from "./introCopy";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";

function Harness({ initial }: { initial?: SetupRecord }) {
  const [record, setRecord] = useState<SetupRecord>(initial ?? emptySetup());
  const Screen = SETUP_SCREENS["1.1"];
  const props = {
    record,
    updateRecord: (u: (r: SetupRecord) => SetupRecord) => setRecord((r) => u(r)),
    navigate: vi.fn(),
  } as unknown as SetupScreenProps;
  return <Screen {...props} />;
}

function noFields(container: HTMLElement) {
  expect(container.querySelectorAll("input, textarea, select, form, [contenteditable]")).toHaveLength(0);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Intro privacy and reload", () => {
  it("has no input, no network call and no Plaid load on 1.1, 1.2 and 1.3", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    const xhrOpen = vi.spyOn(XMLHttpRequest.prototype, "open");
    const beacon = vi.fn();
    vi.stubGlobal("navigator", Object.assign(Object.create(navigator), { sendBeacon: beacon }));

    const { container } = render(<Harness />);
    const ids = ["1.1", "1.2", "1.3"] as const;
    ids.forEach((id, i) => {
      expect(screen.getByRole("heading", { name: INTRO_COPY[id].heading })).toBeInTheDocument();
      noFields(container);
      expect(document.querySelectorAll("script[src*='plaid' i], iframe")).toHaveLength(0);
      expect((window as unknown as { Plaid?: unknown }).Plaid).toBeUndefined();
      if (i < 2) {
        vi.spyOn(Date, "now").mockReturnValue(10_000 * (i + 1));
        fireEvent.click(screen.getByRole("button", { name: INTRO_COPY[id].button }));
      }
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(xhrOpen).not.toHaveBeenCalled();
    expect(beacon).not.toHaveBeenCalled();
  });

  it("a remount with introDone false shows 1.1 again, and startScreen says 1.1", () => {
    const first = render(<Harness />);
    vi.spyOn(Date, "now").mockReturnValue(10_000);
    fireEvent.click(screen.getByRole("button", { name: INTRO_COPY["1.1"].button }));
    expect(screen.getByRole("heading", { name: INTRO_COPY["1.2"].heading })).toBeInTheDocument();
    first.unmount();

    const record = { ...emptySetup(), introDone: false };
    expect(startScreen(record, initialState(), { available: true })).toBe("1.1");
    render(<Harness initial={record} />);
    expect(screen.getByRole("heading", { name: INTRO_COPY["1.1"].heading })).toBeInTheDocument();
    expect("currentScreen" in record).toBe(false);
  });
});
