/**
 * Visual check for screens 1.1 to 1.3 (welcome-and-introduction, Requirement 10.8).
 * Compares the built app (dev server) with the reference pages at 390 x 844,
 * reduced motion forced on. Needs Chrome and the dev server: `npm run dev`.
 * Usage: npm run visual   (APP_URL and CHROME_PATH can override the defaults)
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APP_URL = process.env.APP_URL ?? "http://localhost:5173/";
const OUT = path.join(root, "visual-results");
const TOLERANCE = 0.02;
const VIEWPORT = { width: 390, height: 844, deviceScaleFactor: 1 };

const SCREENS = [
  { id: "1.1", file: "1.1-welcome-opening-screen.html", forward: null },
  { id: "1.2", file: "1.2-welcome-how-it-works.html", forward: ["Get started"] },
  { id: "1.3", file: "1.3-welcome-why-it-helps.html", forward: ["Get started", "Show me how"] },
];

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
  ];
  const found = candidates.find((p) => p && existsSync(p));
  if (!found) throw new Error("Chrome not found. Set CHROME_PATH to the Chrome executable.");
  return found;
}

async function newPage(browser) {
  // A new incognito context means a clear record.
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  await page.setViewport(VIEWPORT);
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  return { page, context };
}

async function clickButton(page, name) {
  const handle = await page.evaluateHandle((label) => {
    return [...document.querySelectorAll("button")].find(
      (b) => (b.textContent ?? "").trim() === label || b.getAttribute("aria-label") === label,
    );
  }, name);
  const el = handle.asElement();
  if (!el) throw new Error(`Button "${name}" not found`);
  await el.click();
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 600));
}

async function shoot(page) {
  return PNG.sync.read(Buffer.from(await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: 390, height: 844 } })));
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
  let failed = false;
  try {
    for (const screen of SCREENS) {
      const ref = await newPage(browser);
      await ref.page.goto(pathToFileURL(path.join(root, "design-reference/screens", screen.file)).href, {
        waitUntil: "networkidle2",
      }).catch(() => {});
      await settle(ref.page);
      const expected = await shoot(ref.page);
      await ref.context.close();

      const app = await newPage(browser);
      await app.page.goto(APP_URL, { waitUntil: "networkidle2" });
      await settle(app.page);
      for (const label of screen.forward ?? []) {
        await clickButton(app.page, label);
        await new Promise((r) => setTimeout(r, 500)); // past the 400ms step lock
        await settle(app.page);
      }
      const actual = await shoot(app.page);
      await app.context.close();

      const diff = new PNG({ width: 390, height: 844 });
      const count = pixelmatch(expected.data, actual.data, diff.data, 390, 844, { threshold: 0.1 });
      const share = count / (390 * 844);
      writeFileSync(path.join(OUT, `${screen.id}-diff.png`), PNG.sync.write(diff));
      const ok = share <= TOLERANCE;
      if (!ok) failed = true;
      console.log(`${screen.id}: ${(share * 100).toFixed(2)}% different ${ok ? "PASS" : "FAIL"} (limit ${TOLERANCE * 100}%)`);
    }
  } finally {
    await browser.close();
  }
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(2);
});
