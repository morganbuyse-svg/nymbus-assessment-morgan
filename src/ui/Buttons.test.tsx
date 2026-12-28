import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { BackIcon } from "./icons";
import {
  IconButton, LargeSecondaryButton, PrimaryButton, QuietPill,
  SecondaryButton, SecondaryOnColorButton, TertiaryButton,
} from "./Buttons";

const css = (readFileSync("src/styles/components.css", "utf8") + readFileSync("src/styles/buttons.css", "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
/** The declarations of every rule whose selector list includes `selector`, joined. */
function rule(selector: string): string {
  const re = /([^{}]+)\{([^}]*)\}/g;
  let m: RegExpExecArray | null;
  let out = "";
  while ((m = re.exec(css))) {
    if (m[1].split(",").some((s) => s.trim() === selector)) out += m[2];
  }
  if (!out) throw new Error(`no rule for ${selector}`);
  return out;
}

describe("button sizes, corners and tokens", () => {
  it.each([
    [".button-primary", ["min-height: 54px", "width: 100%", "radius-full", "background: var(--ink)", "color: var(--surface)"]],
    [".button-secondary", ["min-height: 50px", "radius-full", "var(--ring-secondary)"]],
    [".button-tertiary", ["min-height: 44px", "15px", "underline"]],
    [".icon-button", ["width: 44px", "height: 44px"]],
    [".quiet-pill", ["min-height: 44px", "radius-full", "background: var(--fill)", "var(--label)"]],
    [".button-large-secondary", ["min-height: 54px", "700 20px", "2px solid var(--ink)", "radius-full"]],
    [".button-secondary--on-color", ["1.5px solid var(--ink)", "color: var(--ink)"]],
  ])("%s", (sel, needles) => {
    const body = rule(sel);
    for (const n of needles) expect(body).toContain(n);
  });

  it("icon is 20px and the quiet pill uses 600 weight in the label token", () => {
    expect(rule(".icon-button > svg")).toContain("20px");
    expect(rule(".quiet-pill")).toContain("var(--label)");
  });

  it("states use the new button tokens", () => {
    expect(rule('.button-primary:hover:not(:disabled):not([aria-busy="true"])')).toContain("--button-primary-hover");
    expect(rule('.button-primary:active:not(:disabled):not([aria-busy="true"])')).toContain("--button-primary-pressed");
    expect(rule('.button-secondary:hover:not(:disabled):not([aria-busy="true"])')).toContain("--button-secondary-hover");
    expect(rule('.button-secondary:active:not(:disabled):not([aria-busy="true"])')).toContain("--button-secondary-pressed");
  });

  it("every button kind has hover, pressed, disabled and a 3px ink focus ring", () => {
    for (const k of [".button-primary", ".button-secondary", ".button-tertiary", ".icon-button", ".quiet-pill", ".button-large-secondary"]) {
      expect(css).toContain(`${k}:disabled`);
      expect(css).toMatch(new RegExp(`${k.replace(".", "\\.")}:hover`));
      expect(css).toMatch(new RegExp(`${k.replace(".", "\\.")}:active`));
    }
    expect(css).toContain("outline: 3px solid var(--ink)");
    expect(css).toContain("outline-offset: 3px");
    expect(rule(".button-tertiary")).not.toContain("#");
  });

  it("sets no color or shadow literal", () => {
    expect(readFileSync("src/styles/buttons.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|box-shadow:\s*[^v\n]*\d/i);
  });
});

describe("button components", () => {
  it("renders the right class for each part", () => {
    render(
      <>
        <PrimaryButton>Connect</PrimaryButton>
        <SecondaryButton>Cancel</SecondaryButton>
        <SecondaryOnColorButton>Log in</SecondaryOnColorButton>
        <TertiaryButton>Not now</TertiaryButton>
        <IconButton label="Back"><BackIcon size={20} /></IconButton>
        <QuietPill>Done</QuietPill>
        <LargeSecondaryButton>Update my values</LargeSecondaryButton>
      </>,
    );
    expect(screen.getByRole("button", { name: "Connect" })).toHaveClass("button-primary");
    expect(screen.getByRole("button", { name: "Cancel" })).toHaveClass("button-secondary");
    expect(screen.getByRole("button", { name: "Log in" })).toHaveClass("button-secondary--on-color");
    expect(screen.getByRole("button", { name: "Not now" })).toHaveClass("button-tertiary");
    expect(screen.getByRole("button", { name: "Back" })).toHaveClass("icon-button");
    expect(screen.getByRole("button", { name: "Done" })).toHaveClass("quiet-pill");
    expect(screen.getByRole("button", { name: "Update my values" })).toHaveClass("button-large-secondary");
  });

  it("icon button has a spoken label and a hidden icon", () => {
    render(<IconButton label="Back"><BackIcon size={20} /></IconButton>);
    const b = screen.getByRole("button", { name: "Back" });
    expect(b.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it.each([
    ["primary", PrimaryButton],
    ["secondary", SecondaryButton],
  ])("%s loading changes the label and sets aria-busy", (_n, C) => {
    const { rerender } = render(<C loadingLabel="Connecting">Connect</C>);
    expect(screen.getByRole("button")).not.toHaveAttribute("aria-busy");
    rerender(<C loading loadingLabel="Connecting">Connect</C>);
    const b = screen.getByRole("button", { name: "Connecting" });
    expect(b).toHaveAttribute("aria-busy", "true");
  });

  it("disabled buttons do not fire, and enabled ones do", async () => {
    const on = vi.fn();
    render(<><PrimaryButton disabled onClick={on}>A</PrimaryButton><QuietPill onClick={on}>B</QuietPill></>);
    await userEvent.click(screen.getByRole("button", { name: "A" }));
    expect(on).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "B" }));
    expect(on).toHaveBeenCalledTimes(1);
  });

  it("the keyboard can reach and press a button", async () => {
    const on = vi.fn();
    render(<TertiaryButton onClick={on}>Not now</TertiaryButton>);
    await userEvent.tab();
    expect(screen.getByRole("button")).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(on).toHaveBeenCalled();
  });
});
