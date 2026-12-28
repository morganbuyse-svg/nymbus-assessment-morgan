import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptySetup, type SetupRecord } from "../../setup/record";
import { SETUP_SCREENS } from "./registry";
import type { SetupScreenProps } from "./types";

/**
 * Requirement 10.2 to 10.7: read each reference page (1.1 to 1.3), render the screen, and compare the
 * picture class, the card count, sizes, angles, colors (as tokens), the 1.2 card and check, and the 1.3
 * badge and bloom. Sizes that live in a stylesheet are read from intro.css.
 */
const DIR = "design-reference/screens/";
const PAGES = {
  "1.1": "1.1-welcome-opening-screen.html",
  "1.2": "1.2-welcome-how-it-works.html",
  "1.3": "1.3-welcome-why-it-helps.html",
} as const;
type Id = keyof typeof PAGES;

const tokensCss = readFileSync("design-reference/tokens.css", "utf8");
const introCss = readFileSync("src/screens/setup/intro.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Token names that hold a given hex value, for turning the pages' raw colors into tokens. */
function tokensForHex(hex: string): string[] {
  const want = hex.toLowerCase();
  return [...tokensCss.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)]
    .filter((m) => m[2].toLowerCase() === want)
    .map((m) => m[1]);
}
/** The token a color value stands for. Returns every acceptable name (a raw hex can match several). */
function colorTokens(value: string): string[] {
  const v = value.trim();
  const ref = v.match(/^var\(--([\w-]+)\)$/);
  if (ref) return [ref[1]];
  if (/^#[0-9a-f]{6}$/i.test(v)) return tokensForHex(v);
  return [v];
}
const tokenValue = (name: string) => tokensCss.match(new RegExp(`--${name}:\\s*(\\d+)px`))?.[1];

/** One declaration from a rule in intro.css. */
function cssRule(selector: string): string {
  const esc = selector.replace(/[.>]/g, "\\$&");
  const m = introCss.match(new RegExp(`(?:^|\\})\\s*${esc}\\s*\\{([^}]*)\\}`));
  if (!m) throw new Error(`intro.css has no rule for ${selector}`);
  return m[1];
}
function cssPx(selector: string, prop: string): number {
  const v = cssRule(selector).match(new RegExp(`(?:^|[;\\s])${prop}:\\s*(-?[\\d.]+)px`));
  if (!v) throw new Error(`intro.css ${selector} has no ${prop} in px`);
  return Number(v[1]);
}

function refDoc(id: Id): Document {
  return new DOMParser().parseFromString(readFileSync(DIR + PAGES[id], "utf8"), "text/html");
}
const styleOf = (el: Element) => el.getAttribute("style") ?? "";
const prop = (el: Element, name: string) => styleOf(el).match(new RegExp(`(?:^|;)\\s*${name}:\\s*([^;]+)`))?.[1].trim();
const px = (v: string | undefined) => Number(v?.replace("px", ""));
/** `translate(x, y) rotate(a) scale(s)` as numbers. */
function parsePlace(t: string | undefined) {
  const m = t?.match(/translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)\s*rotate\((-?[\d.]+)deg\)\s*scale\((-?[\d.]+)\)/);
  if (!m) throw new Error(`not a ring-card transform: ${t}`);
  return { x: Number(m[1]) + 0, y: Number(m[2]) + 0, angle: Number(m[3]), scale: Number(m[4]) };
}
/** The category color a page paints on a card: the part after `var(--streak-small),`. */
const paint = (el: Element) => prop(el, "background")?.replace(/^var\(--streak-small\),\s*/, "") ?? "";

function refRingCards(d: Document) {
  return [...d.querySelectorAll("span")].filter((s) => /left: -46px; top: -62px; width: 92px; height: 124px/.test(styleOf(s)));
}

function Harness({ navigate }: { navigate: SetupScreenProps["navigate"] }) {
  const [record, setRecord] = useState<SetupRecord>(emptySetup());
  const Screen = SETUP_SCREENS["1.1"];
  const props = {
    record,
    updateRecord: (u: (r: SetupRecord) => SetupRecord) => setRecord((r) => u(r)),
    navigate,
  } as unknown as SetupScreenProps;
  return <Screen {...props} />;
}
let clock = 0;
const FORWARD = ["Get started", "Show me how"];
function renderScreen(n: 1 | 2 | 3) {
  const view = render(<Harness navigate={vi.fn()} />);
  for (let i = 0; i < n - 1; i++) {
    clock += 10_000;
    vi.spyOn(Date, "now").mockReturnValue(clock);
    fireEvent.click(screen.getByRole("button", { name: FORWARD[i] }));
  }
  return view.container;
}
beforeEach(() => {
  vi.stubGlobal("matchMedia", (q: string) => ({
    matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {},
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); clock = 0; });

describe.each(["1.1", "1.2", "1.3"] as const)("Screen %s matches its reference page", (id) => {
  const n = Number(id[2]) as 1 | 2 | 3;

  it("uses the same picture part, height, corners and light-purple background (10.3, 10.4)", () => {
    const ref = refDoc(id).querySelector('[data-part="picture-xl"]')!;
    const container = renderScreen(n);
    const picture = container.querySelector('[data-part="picture-xl"]')!;
    expect(picture).not.toBeNull();
    expect(picture.className).toContain("intro__picture");
    const rule = cssRule(".intro__picture");
    // Height: the page writes 560px, and the screen uses the token that holds it.
    expect(px(prop(ref, "height"))).toBe(Number(tokenValue("picture-xl")));
    expect(rule).toMatch(/height:\s*var\(--picture-xl\)/);
    // Corners: radius-36 on the bottom two only.
    expect(prop(ref, "border-radius")).toBe("0 0 var(--radius-36) var(--radius-36)");
    expect(rule).toMatch(/border-radius:\s*0 0 var\(--radius-36\) var\(--radius-36\)/);
    // Background and the streak with top gloss over it.
    expect(prop(ref, "background")).toBe("var(--light-purple)");
    expect(rule).toMatch(/background:\s*var\(--light-purple\)/);
    expect(cssRule(".intro__gloss")).toMatch(/background:\s*var\(--streak\),\s*var\(--gloss-top\)/);
    expect(container.querySelector(".intro__gloss")).not.toBeNull();
    // The scene's centre is the page's 195, 272.
    const origin = [...refDoc(id).querySelectorAll("div")].find((d) => /left: 195px; top: 272px/.test(styleOf(d)))!;
    expect(cssPx(".intro__origin", "left")).toBe(px(prop(origin, "left")));
    expect(cssPx(".intro__origin", "top")).toBe(px(prop(origin, "top")));
  });

  it("draws the ring with the same card count, size, corners, places, angles and color tokens (10.2, 10.5)", () => {
    const refCards = refRingCards(refDoc(id));
    const cards = [...renderScreen(n).querySelectorAll<HTMLElement>(".intro__ring-card")];
    expect(cards).toHaveLength(refCards.length);
    expect(cards.length).toBe(35);
    // Size and corners, from the stylesheet against the page.
    const sample = refCards[0];
    expect(cssPx(".intro__ring-card", "width")).toBe(px(prop(sample, "width")));
    expect(cssPx(".intro__ring-card", "height")).toBe(px(prop(sample, "height")));
    expect(cssPx(".intro__ring-card", "left")).toBe(px(prop(sample, "left")));
    expect(cssPx(".intro__ring-card", "top")).toBe(px(prop(sample, "top")));
    const face = sample.querySelector(".card-float")!;
    expect(cssPx(".intro__ring-card > span", "border-radius")).toBe(px(prop(face, "border-radius")));
    expect(cssRule(".intro__ring-card > span")).toMatch(/background:\s*var\(--streak-small\),\s*var\(--card-color\)/);
    refCards.forEach((rc, i) => {
      const refFace = rc.querySelector(".card-float")!;
      // Color as a token, and never plain white.
      const refTokens = colorTokens(paint(refFace));
      const shown = cards[i].querySelector<HTMLElement>(".card-float")!.style.getPropertyValue("--card-color");
      expect(refTokens, `card ${i} color on the page`).toContain(shown.replace(/^var\(--([\w-]+)\)$/, "$1"));
      expect(shown).not.toMatch(/surface|canvas|#fff/i);
      // Where the card sits on 1.1 and 1.2 (on 1.3 it rests in the middle and flies in from this place).
      if (id === "1.3") {
        expect(prop(rc, "transform")).toBe("scale(0.7)");
        expect(cards[i].style.transform).toMatch(/scale\(0\.7\)|translate\(0px, 0px\) rotate\(-?[\d.]+deg\) scale\([\d.]+\)/);
        const start = parsePlace(prop(rc, "--start-place")?.replace(/,(?=\S)/g, ", "));
        const got = cards[i].style.getPropertyValue("--start-place");
        expect(parsePlace(got.replace(/,(?=\S)/g, ", "))).toEqual(start);
      } else {
        expect(parsePlace(cards[i].style.transform)).toEqual(parsePlace(prop(rc, "transform")));
      }
    });
  });
});

describe("Screen 1.2 card and check (10.6)", () => {
  it("shows the ring at 42%, one blue 176 by 236px music card, and a 76px lime check with a 6px white edge", () => {
    const d = refDoc("1.2");
    const container = renderScreen(2);
    // Ring opacity.
    const refRing = [...d.querySelectorAll("div")].find((x) => /left: 195px; top: 272px/.test(styleOf(x)) && /opacity: 0\.42/.test(styleOf(x)))!;
    const wrap = container.querySelector<HTMLElement>(".intro__ring-wrap")!;
    expect(Number(wrap.style.opacity)).toBe(Number(prop(refRing, "opacity")));
    // The card: same box, blue token, music icon.
    const refCard = [...d.querySelectorAll("span")].find((s) => /width: 176px; height: 236px/.test(styleOf(s)))!;
    expect(container.querySelectorAll(".intro__big")).toHaveLength(1);
    expect(cssPx(".intro__big", "width")).toBe(px(prop(refCard, "width")));
    expect(cssPx(".intro__big", "height")).toBe(px(prop(refCard, "height")));
    expect(cssPx(".intro__big", "left")).toBe(px(prop(refCard, "left")));
    expect(cssPx(".intro__big", "top")).toBe(px(prop(refCard, "top")));
    const refFace = refCard.querySelector<HTMLElement>("[style*='background']")!;
    const refBlue = colorTokens(paint(refFace));
    expect(refBlue).toContain("card-blue");
    expect(cssRule(".intro__big-face")).toMatch(/background:\s*var\(--streak-small\),\s*var\(--card-blue\)/);
    expect(refCard.querySelector("use")?.getAttribute("href")).toBe("#icon-music");
    expect(container.querySelector(".intro__big-face svg")).not.toBeNull();
    // The check.
    const refStamp = [...d.querySelectorAll("span")].find((s) => /width: 76px; height: 76px/.test(styleOf(s)))!;
    expect(container.querySelectorAll(".intro__stamp")).toHaveLength(1);
    expect(cssPx(".intro__stamp", "width")).toBe(px(prop(refStamp, "width")));
    expect(cssPx(".intro__stamp", "height")).toBe(px(prop(refStamp, "height")));
    expect(cssPx(".intro__stamp", "left")).toBe(px(prop(refStamp, "left")));
    expect(cssPx(".intro__stamp", "top")).toBe(px(prop(refStamp, "top")));
    expect(prop(refStamp, "background")).toBe("var(--worth-it)");
    expect(cssRule(".intro__stamp")).toMatch(/background:\s*var\(--worth-it\)/);
    expect(prop(refStamp, "box-shadow")).toMatch(/var\(--surface\) 0 0 0 6px/);
    expect(cssRule(".intro__stamp")).toMatch(/outline:\s*6px solid var\(--surface\)/);
  });
});

describe("Screen 1.3 badge and bloom (10.7)", () => {
  it("shows a white badge with a solid ink heart, and eight 78 by 120px cards 45 degrees apart in the page's colors and order", () => {
    const d = refDoc("1.3");
    const container = renderScreen(3);
    // Badge gradient: the page's stops, as tokens.
    const refStops = [...d.querySelectorAll("stop")].map((s) => ({
      offset: Number(s.getAttribute("offset")),
      tokens: colorTokens(s.getAttribute("stop-color")!),
    }));
    const stops = [...container.querySelectorAll("stop")].map((s) => ({
      offset: Number(s.getAttribute("offset")),
      color: s.getAttribute("stop-color")!.replace(/^var\(--([\w-]+)\)$/, "$1"),
    }));
    expect(stops).toHaveLength(refStops.length);
    refStops.forEach((r, i) => {
      expect(stops[i].offset).toBe(r.offset);
      expect(r.tokens).toContain(stops[i].color);
    });
    expect(refStops[refStops.length - 1].tokens).toContain("badge-shade");
    // Heart: solid ink.
    const refHeart = [...d.querySelectorAll("path")].find((p) => p.getAttribute("d")?.startsWith("M50 84 19 53"))!;
    const heart = container.querySelector(".intro__heart")!;
    expect(heart.getAttribute("d")).toBe(refHeart.getAttribute("d"));
    expect(refHeart.getAttribute("fill")).toBe("var(--ink)");
    expect(heart.getAttribute("fill")).toBe("var(--ink)");
    expect(heart.getAttribute("stroke")).toBe(refHeart.getAttribute("stroke"));
    expect(heart.getAttribute("stroke-width")).toBe(refHeart.getAttribute("stroke-width"));
    // Bloom: eight cards, same size, turns, colors and order.
    const refBloom = [...d.querySelectorAll("span")].filter((s) => /width: 78px; height: 120px/.test(styleOf(s)));
    const bloom = [...container.querySelectorAll<HTMLElement>(".intro__bloom-card")];
    expect(refBloom).toHaveLength(8);
    expect(bloom).toHaveLength(8);
    const turns = refBloom.map((b) => Number(prop(b.parentElement!, "transform")?.match(/rotate\((-?[\d.]+)deg\)/)?.[1] ?? 0));
    const shownTurns = bloom.map((b) => Number(b.parentElement!.style.transform.match(/rotate\((-?[\d.]+)deg\)/)![1]));
    expect(shownTurns).toEqual(turns);
    shownTurns.forEach((t, i) => expect(t - (shownTurns[i - 1] ?? t)).toBe(i === 0 ? 0 : 45));
    refBloom.forEach((rb, i) => {
      expect(bloom[i].style.width).toBe(prop(rb, "width"));
      expect(bloom[i].style.height).toBe(prop(rb, "height"));
      expect(bloom[i].style.left).toBe(prop(rb, "left"));
      expect(bloom[i].style.top).toBe(prop(rb, "top"));
      const shown = bloom[i].style.getPropertyValue("--bloom-color").replace(/^var\(--([\w-]+)\)$/, "$1");
      expect(colorTokens(paint(rb)), `bloom card ${i}`).toContain(shown);
    });
    expect(cssPx(".intro__bloom-card", "border-radius")).toBe(px(prop(refBloom[0], "border-radius")));
  });
});
