import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { REWARDS } from "../../setup/onboardingPicks";
import { REWARD_LOOKS } from "./rewardLook";
const tokens = readFileSync("design-reference/tokens.css", "utf8");
describe("reward looks (onboarding Requirements 2.2, 8.1, 12.3)", () => {
  it("has a look for each of the 12 rewards and no others", () => {
    expect(Object.keys(REWARD_LOOKS).sort()).toEqual(REWARDS.map((r) => r.id).sort());
  });
  it("gives each look a shape, a defined color token and an icon", () => {
    for (const [id, look] of Object.entries(REWARD_LOOKS)) {
      expect(look.icon, id).toMatch(/^[Mm]/);
      const token = /^var\((--[a-z-]+)\)$/.exec(look.color)?.[1];
      expect(token, id).toBeDefined();
      expect(tokens).toMatch(new RegExp(`${token}:\\s*#`));
      expect(token).not.toBe("--category-none");
    }
  });
  it("draws Learning with the new --reward-learning token, #B9A8FF", () => {
    expect(REWARD_LOOKS.learning.color).toBe("var(--reward-learning)");
    expect(tokens).toMatch(/--reward-learning:\s*#B9A8FF/);
  });
  it("uses the shapes in the design table", () => {
    expect(Object.fromEntries(Object.entries(REWARD_LOOKS).map(([k, v]) => [k, v.shape]))).toEqual({
      home: "other", "good-food": "dining", "getting-around": "rides", health: "other",
      entertainment: "coffee", technology: "dining", travel: "other", style: "shopping",
      learning: "rides", "friends-and-family": "coffee", giving: "dining", savings: "shopping",
    });
  });
});
