import { describe, expect, it } from "vitest";
import { xpNeededForLevel } from "@/server/catalog/progression";
import { SAFE_HOUSE_REST_COOLDOWN_MS, FREE_NAP_COOLDOWN_MS } from "@/server/catalog/recovery";
import { getBustArrestChance, getHeatBand, getStreetArrestChance, clampHeat } from "@/server/engine/heat";
import { streetJobSuccessChance } from "@/server/engine/job-math";
import { calculatePassiveIncome } from "@/server/engine/passive-sync";
import { applyXp } from "@/server/engine/progression";
import { canRecover, clampInteger } from "@/server/engine/recovery";

describe("streetJobSuccessChance", () => {
  it("is 55 plus 3 per attribute point minus Heat", () => {
    expect(streetJobSuccessChance(8, 10)).toBe(69);
  });

  it("stays within 35–90 before gear", () => {
    expect(streetJobSuccessChance(1, 100)).toBe(35);
    expect(streetJobSuccessChance(20, 0)).toBe(90);
  });

  it("adds Vehicle points but never passes 90", () => {
    expect(streetJobSuccessChance(8, 10, 6)).toBe(75);
    expect(streetJobSuccessChance(20, 0, 9)).toBe(90);
  });
});

describe("heat", () => {
  it("maps Heat to bands at the documented edges", () => {
    expect(getHeatBand(29)).toBe("clear");
    expect(getHeatBand(30)).toBe("watched");
    expect(getHeatBand(50)).toBe("hot");
    expect(getHeatBand(70)).toBe("critical");
    expect(getHeatBand(85)).toBe("locked");
  });

  it("only risks street arrests at high Heat", () => {
    expect(getStreetArrestChance(69)).toBe(0);
    expect(getStreetArrestChance(70)).toBe(4);
    expect(getStreetArrestChance(85)).toBe(8);
  });

  it("lowers bust arrest chance with Security 2 but never below 5", () => {
    expect(getBustArrestChance(10, 1)).toBe(10);
    expect(getBustArrestChance(10, 2)).toBe(5);
    expect(getBustArrestChance(90, 2)).toBe(30);
  });

  it("clamps Heat to 0–100", () => {
    expect(clampHeat(-5)).toBe(0);
    expect(clampHeat(140)).toBe(100);
  });
});

describe("progression", () => {
  it("does not level before the threshold", () => {
    expect(applyXp(1, 0, 119)).toMatchObject({ level: 1, xp: 119, levelsGained: 0 });
  });

  it("levels up at the threshold and carries the remainder", () => {
    expect(applyXp(1, 100, 30)).toMatchObject({ level: 2, xp: 10, skillPointsGained: 1 });
  });

  it("can gain several levels at once", () => {
    const result = applyXp(1, 0, xpNeededForLevel(1) + xpNeededForLevel(2) + 5);
    expect(result).toMatchObject({ level: 3, xp: 5, levelsGained: 2, skillPointsGained: 2 });
  });
});

describe("passive income", () => {
  const hour = 60 * 60 * 1000;

  it("pays the hourly rate for elapsed time", () => {
    expect(calculatePassiveIncome(1, 1, 35, 0, hour * 2)).toBe(70);
  });

  it("pays nothing with no properties or no elapsed time", () => {
    expect(calculatePassiveIncome(0, 1, 35, 0, hour)).toBe(0);
    expect(calculatePassiveIncome(1, 1, 35, hour, hour)).toBe(0);
  });

  it("adds 20% per upgrade level and rounds down to whole dollars", () => {
    expect(calculatePassiveIncome(1, 2, 100, 0, hour)).toBe(120);
    expect(Number.isInteger(calculatePassiveIncome(1, 1, 35, 0, hour / 3))).toBe(true);
  });
});

describe("recovery cooldowns", () => {
  it("allows a first use", () => {
    expect(canRecover(1000, null, "safe-house")).toBe(true);
  });

  it("blocks until the cooldown has fully passed", () => {
    expect(canRecover(SAFE_HOUSE_REST_COOLDOWN_MS - 1, 0 + 1, "safe-house")).toBe(false);
    expect(canRecover(SAFE_HOUSE_REST_COOLDOWN_MS + 1, 1, "safe-house")).toBe(true);
  });

  it("uses a shorter cooldown for naps", () => {
    expect(FREE_NAP_COOLDOWN_MS).toBeLessThan(SAFE_HOUSE_REST_COOLDOWN_MS);
    expect(canRecover(FREE_NAP_COOLDOWN_MS + 1, 1, "nap")).toBe(true);
  });

  it("clamps to a range using whole numbers", () => {
    expect(clampInteger(150.9, 0, 100)).toBe(100);
    expect(clampInteger(-3, 0, 100)).toBe(0);
    expect(clampInteger(42.7, 0, 100)).toBe(42);
  });
});
