/**
 * Visual check for screens 1.1 to 1.3 (welcome-and-introduction, Requirement 10.8) and 2.1 and 2.2
 * (onboarding, Requirement 12.6).
 * 4.1 to 4.6 and 6.1 to 6.6 (reviews, Requirement 17.1) are in checkReviewScreens.
 * 5.1 to 5.5 (dashboard, Requirements 1.8, 8.11, 16.8) are in checkDashboardScreens and checkSettingsSheet.
 * Compares the built app (dev server) with the reference pages at 390 x 844,
 * reduced motion forced on. Needs Chrome and the dev server: `npm run dev`.
 * Usage: npm run visual   (APP_URL and CHROME_PATH can override the defaults)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
  // 2.1 and 2.2 are reached by tapping through the app from a clear record, as the welcome screens are.
  // The record is not set first: an unfinished onboarding starts over, so a set record would open 1.1.
  // Reduced motion is on, so "Let’s go" opens 2.1 at once. On 2.1 the usual 12 are picked.
  { id: "2.1", file: "2.1-onboarding-choose-spending-types.html", forward: ["Get started", "Show me how", "Let’s go"] },
  // On 2.2 the page shows Good food, Entertainment and Learning picked.
  {
    id: "2.2",
    file: "2.2-onboarding-what-feels-rewarding.html",
    forward: ["Get started", "Show me how", "Let’s go", "Next", "Good food", "Entertainment", "Learning"],
  },
];
/**
 * 3.1 to 3.5 (connect-with-plaid, Requirement 15.1). The app is reached by tapping through, with the API and
 * Plaid's script answered by the test (see `mockApi`). Plaid's real window is never opened and no key is used.
 */
const TO_3_1 = [...SCREENS[4].forward, "Next"];
const PLAID_SCREENS = [
  { id: "3.1", file: "3.1-plaid-connect-your-bank.html", mode: null, forward: TO_3_1 },
  { id: "3.2", file: "3.2-plaid-closed-before-finishing.html", mode: "closed", forward: [...TO_3_1, "Choose my bank"] },
  { id: "3.3", file: "3.3-plaid-connection-failed.html", mode: "error", forward: [...TO_3_1, "Choose my bank"] },
  { id: "3.4", file: "3.4-plaid-bank-is-slow.html", mode: "slow", forward: [...TO_3_1, "Choose my bank"], waitMs: 34000 },
  { id: "3.5", file: "3.5-plaid-no-purchases-this-week.html", mode: "no-recent", forward: [...TO_3_1, "Choose my bank"], waitMs: 8000 },
];
/** 3.7 and 3.8 are compared as cropped pieces of the dashboard: the card, and the sheet. */
const PIECES = [
  { id: "3.7", file: "3.7-plaid-bank-needs-fresh-login.html", find: "Your bank needs a fresh login", radius: "26px", open: [] },
  { id: "3.8", file: "3.8-plaid-delete-my-data.html", find: "Delete everything?", radius: "36px", open: ["Settings", "Start over"] },
];
const SAMPLE = JSON.parse(readFileSync(path.join(root, "design-reference/sample-data.json"), "utf8"));
function samplePurchases() {
  return SAMPLE.purchases.map((p) => ({
    id: p.id, store: p.store, amount: p.amount, date: p.date, category: p.category ?? "",
    isRefund: p.amount < 0, needsCategory: !p.category, pending: p.status === "pending", account: "••42",
  }));
}
/** Answer the API and Plaid's script, so the screens show without a server or a key. */
async function mockApi(page, mode, { holdMs = 0, needsLogin = false, startOver = "ok", purchases = null, lastWeek = null } = {}) {
  await page.setRequestInterception(true);
  const json = (req, body, status = 200) =>
    req.respond({ status, contentType: "application/json", body: JSON.stringify(body) });
  page.on("request", async (req) => {
    const url = new URL(req.url());
    if (url.hostname === "cdn.plaid.com") {
      const body = `window.Plaid={create:function(c){return{open:function(){setTimeout(function(){${
        mode === "error" ? "c.onExit({error_code:'ITEM_LOCKED'},{})" : mode === "closed" ? "c.onExit(null,{})" : "c.onSuccess('public-test',{})"
      }},50)},exit:function(){},destroy:function(){}}}};`;
      return req.respond({ status: 200, contentType: "text/javascript", body });
    }
    if (!url.pathname.startsWith("/api/")) return req.continue();
    if (holdMs && url.pathname === "/api/plaid/link-token") await new Promise((r) => setTimeout(r, holdMs));
    if (url.pathname === "/api/config") return json(req, { bankAvailable: true });
    if (url.pathname === "/api/plaid/link-token" || url.pathname === "/api/plaid/update-link-token") return json(req, { linkToken: "link-test" });
    if (url.pathname === "/api/purchases") return json(req, { purchases: purchases ?? samplePurchases(), today: SAMPLE.today });
    if (url.pathname === "/api/import/check") {
      if (needsLogin) return json(req, { status: "needs-login" });
      return json(req, mode === "slow" ? { status: "waiting" } : { status: "ready", lastWeekCount: lastWeek ?? (mode === "no-recent" ? 0 : 5) });
    }
    if (url.pathname === "/api/start-over" && startOver === "hold") await new Promise((r) => setTimeout(r, 4000));
    if (url.pathname === "/api/start-over" && startOver === "fail") return json(req, { error: "x" }, 500);
    return json(req, { ok: true });
  });
}
async function crop(page, rect) {
  await page.mouse.move(389, 843);
  return PNG.sync.read(Buffer.from(await page.screenshot({ type: "png", clip: rect })));
}
function compare(id, expected, actual, label) {
  const w = Math.max(expected.width, actual.width);
  const h = Math.max(expected.height, actual.height);
  const pad = (img) => {
    const out = new PNG({ width: w, height: h });
    PNG.bitblt(img, out, 0, 0, img.width, img.height, 0, 0);
    return out;
  };
  const diff = new PNG({ width: w, height: h });
  const count = pixelmatch(pad(expected).data, pad(actual).data, diff.data, w, h, { threshold: 0.1 });
  const share = count / (w * h);
  writeFileSync(path.join(OUT, `${id}-diff.png`), PNG.sync.write(diff));
  writeFileSync(path.join(OUT, `${id}-app.png`), PNG.sync.write(actual));
  writeFileSync(path.join(OUT, `${id}-reference.png`), PNG.sync.write(expected));
  const sameSize = expected.width === actual.width && expected.height === actual.height;
  const ok = share <= TOLERANCE && sameSize;
  console.log(
    `${id}${label}: ${(share * 100).toFixed(2)}% different, ` +
      `size ${actual.width}x${actual.height} vs ${expected.width}x${expected.height} ${ok ? "PASS" : "FAIL"} (limit ${TOLERANCE * 100}%)`,
  );
  return ok;
}
async function tapThrough(page, labels) {
  for (const label of labels) {
    await clickButton(page, label);
    await new Promise((r) => setTimeout(r, 500));
    await settle(page);
  }
}
async function checkPlaidScreens(browser) {
  let ok = true;
  for (const screen of PLAID_SCREENS.filter((x) => !process.env.ONLY || process.env.ONLY.split(",").includes(x.id))) {
    const ref = await newPage(browser);
    await ref.page.goto(pathToFileURL(path.join(root, "design-reference/screens", screen.file)).href, { waitUntil: "networkidle2" }).catch(() => {});
    await settle(ref.page);
    const expected = await shoot(ref.page);
    await ref.context.close();
    const app = await newPage(browser);
    await mockApi(app.page, screen.mode);
    await app.page.goto(APP_URL, { waitUntil: "networkidle2" });
    await settle(app.page);
    await tapThrough(app.page, screen.forward);
    if (screen.waitMs) await new Promise((r) => setTimeout(r, screen.waitMs));
    await settle(app.page);
    const actual = await shoot(app.page);
    await app.context.close();
    if (!compare(screen.id, expected, actual, "")) ok = false;
  }
  return ok;
}
/** The rectangle of the piece: the element holding `text`, then up to the nearest one with this corner radius. */
const FIND_PIECE = (text, radius) => {
  const all = [...document.querySelectorAll("body *")].filter((el) => (el.textContent ?? "").includes(text));
  const leaf = all[all.length - 1];
  let el = leaf;
  while (el && el !== document.body) {
    const cs = getComputedStyle(el);
    if (cs.borderTopLeftRadius === radius) {
      const r = el.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
    }
    el = el.parentElement;
  }
  return null;
};
async function checkPieces(browser) {
  let ok = true;
  for (const piece of PIECES.filter((x) => !process.env.ONLY || process.env.ONLY.split(",").includes(x.id))) {
    const ref = await newPage(browser);
    await ref.page.goto(pathToFileURL(path.join(root, "design-reference/screens", piece.file)).href, { waitUntil: "networkidle2" }).catch(() => {});
    await settle(ref.page);
    const refRect = await ref.page.evaluate(FIND_PIECE, piece.find, piece.radius);
    const expected = refRect ? await crop(ref.page, refRect) : null;
    await ref.context.close();
    const app = await newPage(browser);
    await mockApi(app.page, "ready", { needsLogin: true });
    await seedDashboard(app.page);
    await app.page.goto(APP_URL, { waitUntil: "networkidle2" });
    await settle(app.page);
    await tapThrough(app.page, piece.open);
    const appRect = await app.page.evaluate(FIND_PIECE, piece.find, piece.radius);
    const actual = appRect ? await crop(app.page, appRect) : null;
    await app.context.close();
    if (!expected || !actual) {
      console.log(`${piece.id}: piece not found (reference ${Boolean(expected)}, app ${Boolean(actual)}) FAIL`);
      ok = false;
    } else if (!compare(piece.id, expected, actual, " (piece only)")) ok = false;
  }
  return ok;
}
/** Seed a finished first review with a bank source, so the dashboard opens (3.7 and 3.8). */
async function seedDashboard(page) {
  await page.evaluateOnNewDocument((sample) => {
    if (localStorage.getItem("worth-it/setup")) return;
    localStorage.setItem("worth-it/setup", JSON.stringify({ version: 1, introDone: true, values: ["good-food"], spendingTypes: ["dining", "shopping", "going-out", "rides", "coffee"], source: "bank", importDone: true, lastWeekCount: 5, motionPaused: false }));
    localStorage.setItem("worth-it/review", JSON.stringify({ version: 1, firstReviewDone: true, ratings: sample, review: null, niceJobPending: false }));
  }, SAMPLE.ratingsAfterFirstReview);
}
/**
 * Other states (Requirement 15.8 to 15.10). Saves a picture of each to visual-results/ and checks
 * what can be read from the page: pressed, loading and error on 3.8, pressed on 3.2, and 3.1 with motion
 * on, which must end on the same picture as reduced motion.
 */
async function checkStates(browser) {
  let ok = true;
  const report = (name, pass, detail) => {
    if (!pass) ok = false;
    console.log(`${name}: ${detail} ${pass ? "PASS" : "FAIL"}`);
  };
  const button = (page, label) =>
    page.evaluateHandle((l) => [...document.querySelectorAll("button")].find((b) => (b.textContent ?? "").trim() === l), label);
  // 3.2 "Try again" while pressed.
  {
    const { page, context } = await newPage(browser);
    await mockApi(page, "closed");
    await page.goto(APP_URL, { waitUntil: "networkidle2" });
    await tapThrough(page, [...TO_3_1, "Choose my bank"]);
    const el = (await button(page, "Try again")).asElement();
    const box = await el.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    // Headless Chrome doesn't set :active from a synthetic press, so force it as DevTools does.
    const cdp = await page.createCDPSession();
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root: doc } = await cdp.send("DOM.getDocument");
    const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: doc.nodeId, selector: ".problem__actions .button-primary" });
    await cdp.send("CSS.forcePseudoState", { nodeId: nodeIds[0], forcedPseudoClasses: ["hover", "active"] });
    await new Promise((r) => setTimeout(r, 300));
    const t = await page.evaluate((b) => {
      const probe = document.createElement("i");
      probe.style.color = "var(--button-primary-pressed)";
      document.body.append(probe);
      const want = getComputedStyle(probe).color;
      probe.remove();
      return { bg: getComputedStyle(b).backgroundColor, want, active: b.matches(":active") };
    }, el);
    writeFileSync(path.join(OUT, "3.2-pressed.png"), await page.screenshot({ type: "png" }));
    report("3.2 pressed", t.bg === t.want, `background ${t.bg}, button-primary-pressed ${t.want}, :active ${t.active}`);
    await context.close();
  }
  // 3.8 loading, then error.
  for (const startOver of ["hold", "fail"]) {
    const { page, context } = await newPage(browser);
    await mockApi(page, "ready", { startOver });
    await seedDashboard(page);
    await page.goto(APP_URL, { waitUntil: "networkidle2" });
    await settle(page);
    await tapThrough(page, ["Settings", "Start over", "Yes, delete my data"]);
    const facts = await page.evaluate(() => {
      const yes = [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.className === "button-primary");
      const alert = document.querySelector('[role="alert"]');
      return { label: yes?.textContent ?? "", busy: yes?.getAttribute("aria-busy"), alert: alert?.textContent ?? "" };
    });
    await page.mouse.move(389, 843);
    writeFileSync(path.join(OUT, `3.8-${startOver === "hold" ? "loading" : "error"}.png`), await page.screenshot({ type: "png" }));
    if (startOver === "hold") report("3.8 loading", facts.busy === "true" && facts.label === "Deleting…", `label "${facts.label}", aria-busy ${facts.busy}`);
    else report("3.8 error", facts.alert.length > 0 && facts.busy !== "true", `alert "${facts.alert}"`);
    await context.close();
  }
  // 3.1 with motion on ends where reduced motion starts.
  {
    const still = await newPage(browser);
    await mockApi(still.page, null);
    await still.page.goto(APP_URL, { waitUntil: "networkidle2" });
    await tapThrough(still.page, TO_3_1);
    const expected = await shoot(still.page);
    await still.context.close();
    const moving = await newPage(browser);
    await moving.page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
    await mockApi(moving.page, null);
    await moving.page.goto(APP_URL, { waitUntil: "networkidle2" });
    await tapThrough(moving.page, TO_3_1);
    await new Promise((r) => setTimeout(r, 3000));
    const actual = await shoot(moving.page);
    await moving.context.close();
    if (!compare("3.1-motion-end", expected, actual, " (motion on, after 3s, against reduced motion)")) ok = false;
  }
  return ok;
}

/**
 * 4.1 to 4.6 and 6.1 to 6.6 (reviews, Requirement 17.1). The card screens open from a saved review state, as a
 * returning visitor would. The mouse does the swiping and leaving ones (4.4, 4.5, 6.2). The endings are reached by
 * rating the last card, with the development-only `?hold=` option drawing one step still.
 * 4.5's page is a moment inside the leave out animation, so it is compared with its picture (4.5-*.png).
 * The reference pages show "Card ••17", so these checks use that account in the made-up purchases.
 */
const FIRST_IDS = ["t3", "t1", "t4", "t5", "t2"];
const FIRST_RATINGS = SAMPLE.ratingsAfterFirstReview;
function reviewPurchases(list) {
  return list.map((p) => ({ ...p, account: "••17" }));
}
/** A made-up Later review of 17: December first, then November, as 6.1 to 6.3 show. */
const LATER_17 = (() => {
  const base = [
    ["t6", "Little Fig", "dining", 88.5, "2026-12-13"],
    ["t10", "Corner Espresso", "coffee", 6.75, "2026-12-12"],
    ["t8", "Streamhouse", "subscriptions", 18.99, "2026-12-08"],
    ["t7", "Paper & Pine", "shopping", 52.4, "2026-12-06"],
    ["t9", "Rideline", "rides", 22.1, "2026-12-05"],
    ["n6", "Little Fig", "dining", 31, "2026-11-30"],
    ["n7", "Loom Supply", "shopping", 64, "2026-11-27"],
    ["n8", "Rideline", "rides", 17.9, "2026-11-25"],
    ...Array.from({ length: 9 }, (_, i) => [`n${9 + i}`, `Store ${9 + i}`, "coffee", 5 + i, `2026-11-${String(20 - i).padStart(2, "0")}`]),
  ];
  return base.map(([id, store, category, amount, date]) => ({
    id, store, amount, date, category, isRefund: false, needsCategory: false, pending: false, account: "••17",
  }));
})();
/** Ten purchases for 6.4 to 6.6: six worth it adding to $278.39, four not. The last card is one of the six. */
const LATER_10 = (() => {
  const worth = [100, 80, 50, 30, 10.39, 8];
  const rows = [
    ...[1, 2, 3, 4].map((n) => [`w${n}`, `Not worth ${n}`, 12 + n, "not-worth-it"]),
    ...worth.map((a, i) => [`y${i + 1}`, `Worth ${i + 1}`, a, "worth-it"]),
  ];
  return rows.map(([id, store, amount], i) => ({
    id, store, amount, date: `2026-12-${String(20 - i).padStart(2, "0")}`, category: ["dining", "coffee", "shopping", "rides", "going-out"][i % 5],
    isRefund: false, needsCategory: false, pending: false, account: "••17",
  }));
})();
const LATER_10_RATINGS = Object.fromEntries(LATER_10.map((p, i) => [p.id, i < 4 ? "not-worth-it" : "worth-it"]));
/** Open on a saved review. `ratings` and `review` are what the app stores; `firstReviewDone` tells the two kinds apart. */
async function seedReview(page, { firstReviewDone, ratings, review }) {
  await page.evaluateOnNewDocument((data) => {
    if (localStorage.getItem("worth-it/setup")) return;
    localStorage.setItem("worth-it/setup", JSON.stringify({ version: 1, introDone: true, values: ["good-food"], spendingTypes: ["dining", "shopping", "going-out", "rides", "coffee"], source: "bank", importDone: true, lastWeekCount: 6, motionPaused: false }));
    localStorage.setItem("worth-it/review", JSON.stringify({ version: 1, firstReviewDone: data.firstReviewDone, ratings: data.ratings, review: data.review, hintSeen: true }));
  }, { firstReviewDone, ratings, review });
}
const firstReview = (cursor) => ({
  firstReviewDone: false,
  ratings: Object.fromEntries(FIRST_IDS.slice(0, cursor).map((id) => [id, FIRST_RATINGS[id]])),
  review: { ids: FIRST_IDS, kind: "first", cursor, rated: FIRST_IDS.slice(0, cursor) },
});
const laterReview = (cursor) => ({
  firstReviewDone: true,
  ratings: { ...FIRST_RATINGS, ...Object.fromEntries(LATER_17.slice(0, cursor).map((p) => [p.id, "worth-it"])) },
  review: { ids: LATER_17.map((p) => p.id), kind: "later", cursor, rated: LATER_17.slice(0, cursor).map((p) => p.id) },
});
const swipe = (dx, dy) => async (page) => {
  const card = await page.$('[role="group"][tabindex="0"]');
  const box = await card.boundingBox();
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + (dx * i) / 10, y + (dy * i) / 10);
  await new Promise((r) => setTimeout(r, 400));
};
const lastLater10 = () => ({
  firstReviewDone: true,
  ratings: Object.fromEntries(Object.entries(LATER_10_RATINGS).slice(0, 9)),
  review: { ids: LATER_10.map((p) => p.id), kind: "later", cursor: 9, rated: LATER_10.slice(0, 9).map((p) => p.id) },
});
const lastFirst = () => ({
  firstReviewDone: false,
  ratings: Object.fromEntries(FIRST_IDS.slice(0, 4).map((id) => [id, FIRST_RATINGS[id]])),
  review: { ids: FIRST_IDS, kind: "first", cursor: 4, rated: FIRST_IDS.slice(0, 4) },
});
const REVIEW_SCREENS = [
  { id: "4.1", file: "4.1-first-review-categorizing-purchases.html", walk: true, waitMs: 0 },
  { id: "4.2", file: "4.2-first-review-ready-to-start.html", walk: true, waitMs: 2600 },
  { id: "4.3", file: "4.3-first-review-rate-a-purchase.html", seed: firstReview(0) },
  { id: "4.4", file: "4.4-first-review-swiping-to-worth-it.html", seed: firstReview(1), act: swipe(96, 0) },
  { id: "4.5", file: "4.5-first-review-leaving-one-out.html", seed: firstReview(2), act: swipe(0, 120), refPicture: true },
  { id: "4.6", file: "4.6-first-review-ending.html", seed: lastFirst(), rateLast: true, hold: "4.6" },
  { id: "6.1", file: "6.1-later-reviews-rate-a-purchase.html", seed: laterReview(0), purchases: LATER_17 },
  { id: "6.2", file: "6.2-later-reviews-swiping-to-worth-it.html", seed: laterReview(2), purchases: LATER_17, act: swipe(96, 0) },
  { id: "6.3", file: "6.3-later-reviews-older-months.html", seed: laterReview(6), purchases: LATER_17 },
  { id: "6.4", file: "6.4-later-reviews-ending-purchases-reviewed.html", seed: lastLater10(), purchases: LATER_10, rateLast: true, hold: "6.4" },
  { id: "6.5", file: "6.5-later-reviews-ending-how-many-worth-it.html", seed: lastLater10(), purchases: LATER_10, rateLast: true, hold: "6.5" },
  { id: "6.6", file: "6.6-later-reviews-ending-dollars-well-spent.html", seed: lastLater10(), purchases: LATER_10, rateLast: true, hold: "6.6" },
];
/** The reference page, with its animations run to the end. */
async function shootReference(browser, file) {
  const ref = await newPage(browser);
  await ref.page.goto(pathToFileURL(path.join(root, "design-reference/screens", file)).href, { waitUntil: "networkidle2" }).catch(() => {});
  await settle(ref.page);
  // The reference pages play some animations (the 4.3 swipe hint, the pop-ins) even with reduced motion on.
  // Run each to its end so the page shows its finished picture, as the app does with reduced motion.
  await ref.page.evaluate(() => {
    for (const a of document.getAnimations()) {
      try { a.finish(); } catch { a.pause(); a.currentTime = 0; }
    }
  });
  await settle(ref.page);
  const picture = await shoot(ref.page);
  await ref.context.close();
  return picture;
}
async function checkReviewScreens(browser) {
  let ok = true;
  for (const screen of REVIEW_SCREENS.filter((x) => !process.env.ONLY || process.env.ONLY.split(",").includes(x.id))) {
    const expected = screen.refPicture ? PNG.sync.read(readFileSync(path.join(root, "design-reference/screens", screen.file.replace(/\.html$/, ".png")))) : await shootReference(browser, screen.file);
    const app = await newPage(browser);
    await mockApi(app.page, "ready", { purchases: screen.purchases ? screen.purchases : reviewPurchases(samplePurchases()), lastWeek: 6 });
    if (screen.seed) await seedReview(app.page, screen.seed);
    await app.page.goto(screen.hold ? `${APP_URL}?hold=${screen.hold}` : APP_URL, { waitUntil: "networkidle2" });
    await settle(app.page);
    if (screen.walk) {
      await tapThrough(app.page, [...TO_3_1, "Choose my bank"]);
      await new Promise((r) => setTimeout(r, screen.waitMs));
    }
    if (screen.rateLast) {
      await clickButton(app.page, "Worth it");
      await new Promise((r) => setTimeout(r, 600));
    }
    // The app moves focus to the current card when a Review opens; the pages draw no focus ring. The focus
    // state is saved on its own (`-focus.png`), and the comparison is made without it.
    if (!screen.hold && !screen.walk) {
      writeFileSync(path.join(OUT, `${screen.id}-focus.png`), await app.page.screenshot({ type: "png" }));
      await app.page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    }
    if (screen.act) await screen.act(app.page);
    await settle(app.page);
    // A held drag must stay where it is, so the pointer is not moved off the card before the picture.
    const actual = await shoot(app.page, { keepPointer: Boolean(screen.act) });
    await app.context.close();
    if (!compare(screen.id, expected, actual, "")) ok = false;
  }
  return ok;
}
/**
 * 5.1 to 5.4 and 5.5 (dashboard, Requirements 1.8, 8.11 and 16.8).
 *
 * The reference pages draw a bigger set of purchases than `design-reference/sample-data.json` holds: $408.20 worth it
 * and $138.50 not (75%), shopping $312.00 and dining $92.70 each with a not-worth-it purchase, five ready to rate,
 * and 19 in December. Comparing against the smaller set would measure the data, not the build. So the check feeds
 * the app a set that adds up to what the pages show (DASH_EXTRA below). The sample file itself is not changed.
 *   Added, all Card ••17 like the pages: x1 Shopping $64.00 (rated not worth it), x2 Dining out $28.50 (rated not
 *   worth it), x3 Going out $19.00 (left unrated, the fifth ready one), x4 Groceries $41.00 (not discretionary, so
 *   it only counts toward the 19). 5.3 uses the same purchases with no ratings: 12 are ready, as the page says.
 *
 * One mask, because the pages leave something out on purpose: the Settings button. screens.md says "The pictures
 * leave it out", so the pages draw no button where the build has one. That 44px circle is painted white in the
 * build's picture before comparing, and nothing else is masked. Any shift in layout is NOT masked: it is a diff.
 */
const DASH_EXTRA = [
  ["x1", "Hollis Home", "shopping", 64, "2026-12-10"],
  ["x2", "Little Fig", "dining", 28.5, "2026-12-09"],
  ["x3", "Mercury Hall", "going-out", 19, "2026-12-04"],
  ["x4", "Greenpoint Grocer", "groceries", 41, "2026-12-07"],
].map(([id, store, category, amount, date]) => ({ id, store, amount, date, category, isRefund: false, needsCategory: false, pending: false, account: "••17" }));
const DASH_PURCHASES = [...reviewPurchases(samplePurchases()), ...DASH_EXTRA];
const DASH_RATINGS = { ...FIRST_RATINGS, x1: "not-worth-it", x2: "not-worth-it" };
const DASH_SCREENS = [
  { id: "5.1", file: "5.1-dashboard-main-view.html", ratings: DASH_RATINGS },
  { id: "5.2", file: "5.2-dashboard-categories-view.html", ratings: DASH_RATINGS, open: ["Categories"] },
  // The waiting icons follow the order the ready purchases come in, and the page draws Going out, Dining out,
  // Shopping, Coffee and Rides clockwise from the top left. With no ratings the dates are not on screen, so the five
  // newest purchases are given dates that put them in that order.
  { id: "5.3", file: "5.3-dashboard-no-ratings-yet.html", ratings: {}, dates: { t1: "2026-12-21", t2: "2026-12-20", t3: "2026-12-19", t4: "2026-12-18", t5: "2026-12-17" } },
  // The page shows Night Owl Ramen with Worth it chosen, which is how the sample ratings have it.
  { id: "5.4", file: "5.4-dashboard-purchase-details.html", ratings: DASH_RATINGS, open: [["row", "Night Owl Ramen"]] },
];
async function seedDash(page, ratings) {
  await seedReview(page, { firstReviewDone: true, ratings, review: null });
}
async function openRow(page, store) {
  const ok = await page.evaluate((s) => {
    const b = [...document.querySelectorAll("button")].find((x) => (x.getAttribute("aria-label") ?? "").startsWith(s));
    b?.click();
    return Boolean(b);
  }, store);
  if (!ok) throw new Error(`Row "${store}" not found`);
}
async function checkDashboardScreens(browser) {
  let ok = true;
  const mask = process.env.NO_MASK ? false : true;
  for (const screen of DASH_SCREENS.filter((x) => !process.env.ONLY || process.env.ONLY.split(",").includes(x.id))) {
    const expected = await shootReference(browser, screen.file);
    const app = await newPage(browser);
    const purchases = screen.dates ? DASH_PURCHASES.map((p) => ({ ...p, date: screen.dates[p.id] ?? p.date })) : DASH_PURCHASES;
    await mockApi(app.page, "ready", { purchases, lastWeek: 6 });
    await seedDash(app.page, screen.ratings);
    await app.page.goto(APP_URL, { waitUntil: "networkidle2" });
    await settle(app.page);
    for (const step of screen.open ?? []) {
      if (Array.isArray(step) && step[0] === "row") await openRow(app.page, step[1]);
      else await clickButton(app.page, Array.isArray(step) ? step[0] : step);
      await new Promise((r) => setTimeout(r, 500));
      await settle(app.page);
    }
    await app.page.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
    const button = await app.page.evaluate(() => {
      const b = document.querySelector('button[aria-label="Settings"]');
      const r = b?.getBoundingClientRect();
      return r ? { x: Math.floor(r.x) - 1, y: Math.floor(r.y) - 1, w: Math.ceil(r.width) + 2, h: Math.ceil(r.height) + 2 } : null;
    });
    const actual = await shoot(app.page);
    await app.context.close();
    if (mask && button && screen.id !== "5.4") {
      for (let y = Math.max(0, button.y); y < Math.min(844, button.y + button.h); y++)
        for (let x = Math.max(0, button.x); x < Math.min(390, button.x + button.w); x++) {
          const i = (y * 390 + x) * 4;
          actual.data[i] = actual.data[i + 1] = actual.data[i + 2] = 255;
          actual.data[i + 3] = 255;
        }
    }
    if (!compare(screen.id, expected, actual, mask && button && screen.id !== "5.4" ? " (Settings button masked)" : "")) ok = false;
  }
  return ok;
}
/**
 * 5.5. The pages draw no Settings sheet, so the comparison is with the sheet in design-reference/system/components.html
 * (the "Sheet" part, which is the 3.8 sheet). Its picture and text differ from Settings, so the check compares what
 * the sheet part fixes: where the sheet sits, its top corners, its colors, the scrim, the 44px close button and its
 * place in the menu row, and the padding. Both are read from the browser, and a picture of the build is saved.
 */
async function checkSettingsSheet(browser) {
  const read = () => {
    const rgb = (el) => (el ? getComputedStyle(el).backgroundColor : null);
    const dialog = document.querySelector('[role="dialog"]');
    const close = dialog?.querySelector('button[aria-label="Close"]');
    const r = (el) => {
      const b = el?.getBoundingClientRect();
      return b ? { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) } : null;
    };
    const dr = r(dialog);
    const frame = r(dialog?.parentElement);
    const scrim = [...document.querySelectorAll("body *")].find((el) => {
      const cs = getComputedStyle(el);
      return cs.backgroundColor === "rgba(8, 12, 20, 0.6)";
    });
    const cs = dialog ? getComputedStyle(dialog) : null;
    const cr = r(close);
    const heading = dialog?.querySelector("h1, h2");
    return {
      sheet: dr && frame && { left: dr.x - frame.x, right: frame.w - (dr.x - frame.x + dr.w), bottom: frame.h - (dr.y - frame.y + dr.h) },
      corners: cs && `${cs.borderTopLeftRadius} ${cs.borderTopRightRadius} ${cs.borderBottomLeftRadius}`,
      background: rgb(dialog),
      scrim: rgb(scrim),
      scrimCovers: scrim && frame ? JSON.stringify([r(scrim).x - frame.x, r(scrim).y - frame.y, r(scrim).w, r(scrim).h]) : null,
      close: cr && dr && { w: cr.w, h: cr.h, fromRight: dr.x + dr.w - (cr.x + cr.w), fromTop: cr.y - dr.y, background: rgb(close) },
      headingSize: heading ? getComputedStyle(heading).fontSize : null,
    };
  };
  const refPage = await newPage(browser);
  await refPage.page.goto(pathToFileURL(path.join(root, "design-reference/system/components.html")).href, { waitUntil: "networkidle2" }).catch(() => {});
  await settle(refPage.page);
  // The part is drawn at 0.897 scale. Read it at full size by taking the scale off.
  await refPage.page.evaluate(() => {
    const d = document.querySelector('[role="dialog"][aria-label="Delete your data"]');
    let el = d;
    while (el && el !== document.body) {
      if (el.style?.transform?.startsWith("scale")) el.style.transform = "none";
      el = el.parentElement;
    }
  });
  const want = await refPage.page.evaluate(read);
  await refPage.context.close();
  const app = await newPage(browser);
  await mockApi(app.page, "ready");
  await seedDash(app.page, DASH_RATINGS);
  await app.page.goto(APP_URL, { waitUntil: "networkidle2" });
  await settle(app.page);
  await tapThrough(app.page, ["Settings"]);
  const got = await app.page.evaluate(read);
  writeFileSync(path.join(OUT, "5.5-app.png"), await app.page.screenshot({ type: "png" }));
  await app.context.close();
  const fails = [];
  const same = (name, a, b) => {
    if (JSON.stringify(a) !== JSON.stringify(b)) fails.push(`${name}: build ${JSON.stringify(a)}, sheet part ${JSON.stringify(b)}`);
  };
  same("sheet left, right and bottom", got.sheet, want.sheet);
  same("corners", got.corners, want.corners);
  same("sheet background", got.background, want.background);
  same("scrim", got.scrim, want.scrim);
  same("scrim covers the screen", got.scrimCovers, want.scrimCovers);
  same("close button size and place", got.close && { w: got.close.w, h: got.close.h, fromRight: got.close.fromRight, fromTop: got.close.fromTop }, want.close && { w: want.close.w, h: want.close.h, fromRight: want.close.fromRight, fromTop: want.close.fromTop });
  console.log(`5.5 (sheet part, read from the page): ${fails.length ? fails.join("; ") : "all match"} ${fails.length ? "FAIL" : "PASS"}`);
  console.log(`5.5 details: close background build ${got.close?.background}, sheet part ${want.close?.background}; heading ${got.headingSize} vs ${want.headingSize}`);
  return fails.length === 0;
}
/** 2.1 at other phone widths: no wrapped names past two lines, and no sideways scroll. */
const WIDTHS = [320, 430];
const TO_2_1 = ["Get started", "Show me how", "Let’s go"];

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
  // While a screen animates in, a picture can lie over the button for a moment. Then click it directly.
  await el.click().catch(() => el.evaluate((b) => b.click()));
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await new Promise((r) => setTimeout(r, 600));
}

async function shoot(page, { keepPointer = false } = {}) {
  if (!keepPointer) await page.mouse.move(389, 843); // no hover state left from the last tap
  return PNG.sync.read(Buffer.from(await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: 390, height: 844 } })));
}

async function checkWidths(browser) {
  let ok = true;
  for (const width of WIDTHS) {
    const { page, context } = await newPage(browser);
    await page.setViewport({ width, height: 844, deviceScaleFactor: 1 });
    await page.goto(APP_URL, { waitUntil: "networkidle2" });
    await settle(page);
    for (const label of TO_2_1) {
      await clickButton(page, label);
      await new Promise((r) => setTimeout(r, 500));
      await settle(page);
    }
    const result = await page.evaluate(() => {
      const doc = document.documentElement;
      const labels = [...document.querySelectorAll(".choice-tile__label")];
      const wrapped = labels
        .filter((el) => el.getBoundingClientRect().height > 2 * parseFloat(getComputedStyle(el).lineHeight) + 1)
        .map((el) => el.textContent);
      const twoLines = labels
        .filter((el) => el.getBoundingClientRect().height > 1.5 * parseFloat(getComputedStyle(el).lineHeight))
        .map((el) => el.textContent);
      return { sideways: doc.scrollWidth > doc.clientWidth, tiles: labels.length, wrapped, twoLines };
    });
    await context.close();
    const pass = !result.sideways && result.wrapped.length === 0 && result.tiles === 24;
    if (!pass) ok = false;
    console.log(
      `2.1 at ${width}px: ${result.tiles} tiles, sideways scroll: ${result.sideways ? "yes" : "no"}, ` +
        `names on two lines: ${result.twoLines.length ? result.twoLines.join(", ") : "none"}, ` +
        `names past two lines: ${result.wrapped.length ? result.wrapped.join(", ") : "none"} ${pass ? "PASS" : "FAIL"}`,
    );
  }
  return ok;
}
async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: findChrome(), headless: true });
  let failed = false;
  const only = process.env.ONLY ? process.env.ONLY.split(",") : null;
  try {
    for (const screen of only ? [] : SCREENS) {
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
    if (!only && !(await checkWidths(browser))) failed = true;
    if (!(await checkPlaidScreens(browser))) failed = true;
    if (!(await checkPieces(browser))) failed = true;
    if (!(await checkReviewScreens(browser))) failed = true;
    if (!(await checkDashboardScreens(browser))) failed = true;
    if (!only || only.includes("5.5")) if (!(await checkSettingsSheet(browser))) failed = true;
    if (!only || only.includes("states")) if (!(await checkStates(browser))) failed = true;
  } finally {
    await browser.close();
  }
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(2);
});
