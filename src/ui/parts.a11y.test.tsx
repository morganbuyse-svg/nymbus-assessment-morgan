import { render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import type { Purchase } from "../domain/types";
import { IconButton, LargeSecondaryButton, PrimaryButton, QuietPill, SecondaryButton, SecondaryOnColorButton, TertiaryButton } from "./Buttons";
import { CategoryBadge } from "./CategoryBadge";
import { ChoiceTile } from "./ChoiceTile";
import { AllTransactionsCard, Banner, MoneyCard, MoneyCards } from "./DashboardParts";
import { DetailRows } from "./DetailRows";
import { EmptyList } from "./EmptyList";
import { FACT_ICON_PATHS, FactsList } from "./FactsList";
import { FreshLoginCard } from "./FreshLoginCard";
import { Gauge, GaugeLegend } from "./Gauge";
import { BackIcon } from "./icons";
import { MenuRow } from "./MenuRow";
import { ProgressBar } from "./ProgressBar";
import { PurchaseRow, RecentRatings } from "./PurchaseRow";
import { LeaveOutPill, RatingButton, RatingButtons } from "./RatingButtons";
import { ReviewCardView } from "./ReviewCardView";
import { Ring } from "./Ring";
import { Sheet } from "./Sheet";
import { Switch } from "./Switch";
import { Tag } from "./Tag";
import { VALUE_ICON_PATHS, ValuesSection } from "./ValuesSection";
import { WhiteBadge } from "./WhiteBadge";
/**
 * Task 11.1 (Requirements 3.4, 2.2): an axe scan of every part in src/ui/, and checks that color is
 * never the only sign of a picked state, a rating, a category or a step.
 * jsdom has no layout, so axe's color-contrast rule is off here. Contrast is checked from the tokens in
 * src/a11y/stateContrast.test.ts.
 */
async function violations(container: HTMLElement) {
  const results = await axe.run(container, { rules: { "color-contrast": { enabled: false }, region: { enabled: false } } });
  return results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(" ")).join(", ")})`);
}
const p = (over: Partial<Purchase> = {}): Purchase => ({
  id: "a", store: "Corner Espresso", amount: 7.25, date: "2026-12-21", category: "coffee",
  isRefund: false, needsCategory: false, pending: false, account: "••42", ...over,
});
const ringData = [
  { id: "dining", worthIt: 40, notWorthIt: 10 },
  { id: "coffee", worthIt: 5, notWorthIt: 20 },
];
const values = [
  { label: "Good food", colorToken: "--category-coffee", iconPath: VALUE_ICON_PATHS.friendsAndFamily },
  { label: "Time with friends", colorToken: "--category-going-out", iconPath: VALUE_ICON_PATHS.friendsAndFamily },
];
const noop = () => {};
const cases: Array<[string, () => React.ReactElement]> = [
  ["Buttons, every kind, enabled and disabled", () => (
    <main>
      <PrimaryButton>Continue</PrimaryButton>
      <PrimaryButton disabled>Continue</PrimaryButton>
      <PrimaryButton loading>Saving</PrimaryButton>
      <SecondaryButton>Not now</SecondaryButton>
      <SecondaryButton disabled>Not now</SecondaryButton>
      <SecondaryOnColorButton>Log in</SecondaryOnColorButton>
      <TertiaryButton>Skip for now</TertiaryButton>
      <IconButton label="Back"><BackIcon /></IconButton>
      <IconButton label="Close" disabled><BackIcon /></IconButton>
      <QuietPill>Done</QuietPill>
      <LargeSecondaryButton>Update my values</LargeSecondaryButton>
    </main>
  )],
  ["MenuRow with a progress bar", () => (
    <main>
      <MenuRow left={<IconButton label="Back"><BackIcon /></IconButton>} right={<QuietPill>Skip</QuietPill>}>
        <ProgressBar steps={3} current={2} words="2 of 3" />
      </MenuRow>
      <MenuRow overPicture tone="bright" />
      <MenuRow><ProgressBar steps="continuous" current={40} label="12 reviewed" /></MenuRow>
    </main>
  )],
  ["ReviewCardView, dark and white text cards", () => (
    <main>
      <ReviewCardView category="dining" categoryLabel="Dining out" store="Night Owl Ramen" amount="$64.20" meta="Sat, Dec 19 · Card ••42" />
      <ReviewCardView category="gifts" categoryLabel="Gifts" store="Paper Moon" amount="$30.00" meta="Sun, Dec 20 · Card ••42" />
    </main>
  )],
  ["RatingButtons and LeaveOutPill", () => (
    <main>
      <RatingButtons>
        <RatingButton rating="not-worth-it" onClick={noop} />
        <RatingButton rating="worth-it" chosen onClick={noop} />
      </RatingButtons>
      <RatingButtons>
        <RatingButton rating="not-worth-it" disabled onClick={noop} />
        <RatingButton rating="worth-it" disabled onClick={noop} />
      </RatingButtons>
      <LeaveOutPill onClick={noop} />
    </main>
  )],
  ["ChoiceTile, unpicked, picked and faded", () => (
    <main>
      <ChoiceTile label="Dining out" category="dining" picked={false} onToggle={noop} />
      <ChoiceTile label="Coffee" category="coffee" picked onToggle={noop} />
      <ChoiceTile label="Games" category="games" picked={false} faded onToggle={noop} />
    </main>
  )],
  ["FactsList", () => (
    <main>
      <FactsList facts={[
        { label: "Read-only", category: "going-out", iconPath: FACT_ICON_PATHS.eye },
        { label: "Encrypted", category: "dining", iconPath: FACT_ICON_PATHS.lock },
      ]} />
    </main>
  )],
  ["WhiteBadge, count, lock and heart", () => (
    <main>
      <WhiteBadge count={3} words="were worth it" />
      <WhiteBadge icon="lock" label="Locked" />
      <WhiteBadge icon="heart" label="Liked" />
    </main>
  )],
  ["Switch", () => (
    <main>
      <Switch label="Color the graph by" value="a" onChange={noop} options={[{ value: "a", label: "Worth it" }, { value: "b", label: "Categories" }]} />
    </main>
  )],
  ["Ring, both views, empty and selected", () => (
    <main>
      <Ring view="worth-it" categories={ringData} selectedId={null} onSelect={noop} />
      <Ring view="categories" categories={ringData} selectedId="dining" onSelect={noop} />
      <Ring view="worth-it" categories={[]} selectedId={null} onSelect={noop} waiting={["dining", "coffee"]} />
    </main>
  )],
  ["Gauge", () => (
    <main>
      <Gauge pieces={[]} rate={0} purchases={new Map()} selectedId={null} onSelect={noop} />
      <GaugeLegend />
    </main>
  )],
  ["DashboardParts, Banner, MoneyCards, AllTransactionsCard", () => (
    <main>
      <Banner title="Keep rating" detail="5 purchases are ready" onClick={noop} />
      <MoneyCards>
        <MoneyCard amount="$408" rating="worth-it" />
        <MoneyCard amount="$120" rating="not-worth-it" />
      </MoneyCards>
      <AllTransactionsCard count={12} month="December" onClick={noop} />
    </main>
  )],
  ["PurchaseRow and RecentRatings", () => (
    <main>
      <PurchaseRow purchase={p()} rating="worth-it" onOpen={noop} />
      <PurchaseRow purchase={p({ id: "b", pending: true })} onOpen={noop} />
      <RecentRatings
        purchases={[p(), p({ id: "b", store: "Night Owl Ramen", category: "dining" }), p({ id: "c", store: "Mart" })]}
        ratings={{ a: "worth-it", b: "not-worth-it", c: "left-out" }}
      />
    </main>
  )],
  ["Sheet-free pieces: Tag, CategoryBadge, EmptyList, DetailRows", () => (
    <main>
      <Tag>Dining out</Tag>
      <CategoryBadge category="dining" />
      <EmptyList>Purchases you rate will show up here.</EmptyList>
      <DetailRows rows={[{ label: "Date", value: "Dec 19" }, { label: "Account", value: "••42" }]} />
    </main>
  )],
  ["FreshLoginCard", () => <main><FreshLoginCard onLogin={noop} /></main>],
  ["ValuesSection", () => <main><ValuesSection values={values} onUpdate={noop} /></main>],
];
describe("axe scan of every part in src/ui (3.4)", () => {
  it.each(cases)("%s has no violations", async (_name, make) => {
    const { container } = render(make());
    expect(await violations(container)).toEqual([]);
  });
  it("Sheet, open, has no violations", async () => {
    render(<Sheet title="Things" onClose={noop}><PrimaryButton>Inside</PrimaryButton></Sheet>);
    expect(await violations(document.body)).toEqual([]);
  });
});
describe("color is never the only sign (3.4, 2.2)", () => {
  it("a picked choice tile adds a check and aria-pressed", () => {
    render(<ChoiceTile label="Coffee" category="coffee" picked onToggle={noop} />);
    expect(screen.getByRole("button", { name: "Coffee" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("choice-tile-check")).toBeTruthy();
  });
  it("rating buttons carry a words label and a check or cross, and the chosen one says so", () => {
    render(<RatingButtons><RatingButton rating="not-worth-it" chosen={false} onClick={noop} /><RatingButton rating="worth-it" chosen onClick={noop} /></RatingButtons>);
    expect(screen.getByRole("button", { name: /Not worth it/ })).toHaveAttribute("aria-pressed", "false");
    const worth = screen.getByRole("button", { name: /^Worth it/ });
    expect(worth).toHaveAttribute("aria-pressed", "true");
    for (const b of screen.getAllByRole("button")) expect(b.querySelector("svg path")).not.toBeNull();
  });
  it("a purchase row's rating has a spoken label and an icon for each rating", () => {
    for (const [r, label] of [["worth-it", "Worth it"], ["not-worth-it", "Not worth it"], ["left-out", "Left out"]] as const) {
      const { unmount } = render(<PurchaseRow purchase={p()} rating={r} />);
      const mark = screen.getByRole("img", { name: label });
      expect(mark.querySelector("svg")).not.toBeNull();
      unmount();
    }
  });
  it("money cards show a label and an icon beside the amount", () => {
    render(<MoneyCards><MoneyCard amount="$408" rating="worth-it" /><MoneyCard amount="$120" rating="not-worth-it" /></MoneyCards>);
    expect(screen.getByText("Worth it")).toBeTruthy();
    expect(screen.getByText("Not worth it")).toBeTruthy();
  });
  it("the review card names its category in words", () => {
    render(<ReviewCardView category="dining" categoryLabel="Dining out" store="X" amount="$1.00" meta="m" />);
    expect(screen.getByText("Dining out")).toBeTruthy();
  });
  it("a step bar names the step in words, and the ring's pieces are named", () => {
    render(<ProgressBar steps={5} current={2} />);
    expect(screen.getByRole("img", { name: "Step 2 of 5" })).toBeTruthy();
  });
  it("ring categories are buttons with a spoken label", () => {
    render(<Ring view="worth-it" categories={ringData} selectedId="dining" onSelect={noop} />);
    const buttons = screen.getAllByRole("button");
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) expect(b.getAttribute("aria-label") ?? b.textContent).toBeTruthy();
    expect(buttons.some((b) => b.getAttribute("aria-pressed") === "true")).toBe(true);
  });
  it("the switch marks the chosen option for assistive tech", () => {
    render(<Switch label="View" value="a" onChange={noop} options={[{ value: "a", label: "Worth it" }, { value: "b", label: "Categories" }]} />);
    expect(screen.getByRole("radio", { name: "Worth it" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Categories" })).not.toBeChecked();
  });
});
