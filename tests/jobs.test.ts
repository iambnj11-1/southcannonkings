import { afterEach, describe, expect, it, vi } from "vitest";
import { RIVALS } from "@/server/catalog/fights";
import { findGear } from "@/server/catalog/gear";
import { STREET_JOBS, TIERS, findStreetJob, findTier } from "@/server/catalog/jobs";
import { fighterPower, fightWinChance } from "@/server/engine/fight-math";
import { fightRival } from "@/server/engine/fights";
import { checkGearPurchase } from "@/server/engine/gear-math";
import { getStreetJobOdds } from "@/server/engine/job-odds";
import { jobPayout, rollJobEvent, streetJobSuccessChance } from "@/server/engine/job-math";
import { runStreetJob } from "@/server/engine/jobs";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

/** Makes the next rolls come out as the given values, in order (0–99). The last value repeats. */
function rolls(...values: number[]) {
  let index = 0;
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((array: Uint32Array) => {
    array[0] = values[Math.min(index++, values.length - 1)];
    return array;
  }) as typeof crypto.getRandomValues);
}
afterEach(() => vi.restoreAllMocks());

const perEnergy = (job: { basePayout: number; energyCost: number }) => job.basePayout / job.energyCost;

describe("job catalog", () => {
  it("has three jobs in each of four tiers", () => {
    for (const tier of TIERS) expect(STREET_JOBS.filter((job) => job.tier === tier.tier)).toHaveLength(3);
    expect(TIERS.map((tier) => tier.minLevel)).toEqual([1, 3, 6, 10]);
  });

  it("pays more per Energy, and gives more XP per Energy, at every tier", () => {
    const average = (tier: number, pick: (job: (typeof STREET_JOBS)[number]) => number) => {
      const jobs = STREET_JOBS.filter((job) => job.tier === tier);
      return jobs.reduce((sum, job) => sum + pick(job), 0) / jobs.length;
    };
    for (let tier = 2; tier <= 4; tier++) {
      expect(average(tier, perEnergy)).toBeGreaterThan(average(tier - 1, perEnergy));
      expect(average(tier, (job) => job.xpGain / job.energyCost)).toBeGreaterThan(average(tier - 1, (job) => job.xpGain / job.energyCost));
      expect(average(tier, (job) => job.heatGain)).toBeGreaterThan(average(tier - 1, (job) => job.heatGain));
    }
  });

  it("uses all six attributes", () => {
    expect(new Set(STREET_JOBS.map((job) => job.attribute))).toEqual(
      new Set(["strength", "dexterity", "endurance", "intelligence", "charisma", "streetSmarts"]),
    );
  });

  it("keeps the original three jobs as they were", () => {
    expect(findStreetJob("courier")).toMatchObject({ basePayout: 55, energyCost: 8, heatGain: 2, xpGain: 18, tier: 1 });
    expect(findStreetJob("swap")).toMatchObject({ basePayout: 85, energyCost: 12, tier: 1 });
    expect(findStreetJob("lookout")).toMatchObject({ basePayout: 70, energyCost: 10, tier: 1 });
  });

  it("makes only tier IV failures pay nothing", () => {
    expect(TIERS.map((tier) => tier.failPayoutShare)).toEqual([0.35, 0.35, 0.35, 0]);
    expect(TIERS.map((tier) => tier.failArrestChance)).toEqual([0, 0, 5, 15]);
  });
});

describe("events and payout math", () => {
  it("splits rolls into bonus (0–9), tip-off (10–15), heat spike (16–23) and nothing", () => {
    expect([0, 9].map(rollJobEvent)).toEqual(["bonus", "bonus"]);
    expect([10, 15].map(rollJobEvent)).toEqual(["tipoff", "tipoff"]);
    expect([16, 23].map(rollJobEvent)).toEqual(["heat", "heat"]);
    expect([24, 99].map(rollJobEvent)).toEqual([null, null]);
  });

  it("pays full on success, +30% with a bonus find, a share on failure", () => {
    expect(jobPayout(100, true, 0.35, null)).toBe(100);
    expect(jobPayout(100, true, 0.35, "bonus")).toBe(130);
    expect(jobPayout(100, false, 0.35, null)).toBe(35);
    expect(jobPayout(700, false, 0, null)).toBe(0);
  });
});

describe("runStreetJob (real SQL)", () => {
  const base = { cash: 0, energy: 100, heat: 0, dexterity: 9, strength: 9, endurance: 9, intelligence: 9, charisma: 9, street_smarts: 9 };

  it("refuses a job above your level and spends nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base, level: 1 });

    const result = await runStreetJob("c1", "warehouse");

    expect(result.ok).toBe(false);
    expect(readCharacter(sqlite)).toMatchObject({ energy: 100, cash: 0 });
  });

  it("opens each tier at its level", async () => {
    for (const [level, key] of [[3, "collection"], [6, "warehouse"], [10, "truck_tip"]] as const) {
      const { sqlite } = createTestDb();
      insertCharacter(sqlite, { ...base, level });
      rolls(0, 99, 99);
      expect((await runStreetJob("c1", key)).ok).toBe(true);
      expect(readCharacter(sqlite).energy).toBe(100 - findStreetJob(key)!.energyCost);
    }
  });

  it("pays the base amount on a plain success", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base });
    rolls(0, 99, 99); // success, no event, no arrest

    const result = await runStreetJob("c1", "courier");

    expect(result).toMatchObject({ ok: true, succeeded: true, event: null, payout: 55 });
    expect(readCharacter(sqlite)).toMatchObject({ cash: 55, heat: 2, energy: 92 });
  });

  it("a bonus find adds 30% cash", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base });
    rolls(0, 5, 99);

    const result = await runStreetJob("c1", "courier");

    expect(result).toMatchObject({ event: "bonus", payout: 71, bonusCash: 16 });
    expect(readCharacter(sqlite).cash).toBe(71);
  });

  it("a tip-off gives 3 Energy back", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base });
    rolls(0, 12, 99);

    const result = await runStreetJob("c1", "courier");

    expect(result).toMatchObject({ event: "tipoff", energyRefund: 3 });
    expect(readCharacter(sqlite).energy).toBe(100 - 8 + 3);
  });

  it("a heat spike adds 3 Heat", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base });
    rolls(0, 20, 99);

    expect(await runStreetJob("c1", "courier")).toMatchObject({ event: "heat", heatGain: 5 });
    expect(readCharacter(sqlite).heat).toBe(5);
  });

  it("refuses to run at the Heat lockout, and works just under it", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base, heat: 85 });
    const refused = await runStreetJob("c1", "courier");
    expect(refused.ok).toBe(false);
    expect(refused.ok === false && refused.reason).toMatch(/too hot/i);
    expect(readCharacter(sqlite).energy).toBe(base.energy);

    sqlite.prepare("UPDATE characters SET heat = 84").run();
    rolls(0, 20, 99);
    expect((await runStreetJob("c1", "courier")).ok).toBe(true);
    expect(readCharacter(sqlite).heat).toBeLessThanOrEqual(100);
  });

  it("refuses when dead", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base, status: "dead" });
    expect((await runStreetJob("c1", "courier")).ok).toBe(false);
  });

  it("a tier II failure still pays 35% and cannot get you caught by that alone", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base, level: 3 });
    rolls(99, 99, 0); // fail; high-Heat arrest roll misses; a stray low roll is never used for tier II

    const result = await runStreetJob("c1", "collection");

    expect(result).toMatchObject({ ok: true, succeeded: false, arrested: false, payout: 52, event: null });
    expect(readCharacter(sqlite).heat).toBe(4 + 2);
  });

  it("a tier III failure can get you arrested (5%)", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base, level: 6, cash: 1000 });
    rolls(99, 99, 4);

    const result = await runStreetJob("c1", "warehouse");

    expect(result).toMatchObject({ succeeded: false, arrested: true });
    expect(readCharacter(sqlite).status).toBe("jail");
  });

  it("a tier III failure is safe when the arrest roll misses", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base, level: 6 });
    rolls(99, 99, 5);
    expect(await runStreetJob("c1", "warehouse")).toMatchObject({ succeeded: false, arrested: false, payout: 101 });
  });

  it("a tier IV failure pays nothing, adds 3 extra Heat, and can get you arrested (15%)", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base, level: 10, cash: 500 });
    rolls(99, 99, 14);

    const result = await runStreetJob("c1", "truck_tip");

    expect(result).toMatchObject({ succeeded: false, arrested: true, payout: 0 });
    expect(readCharacter(sqlite).heat).toBe(10 + 3);
  });

  it("a tier IV failure with a missed arrest roll pays 0 and stays free", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base, level: 10 });
    rolls(99, 99, 15);

    expect(await runStreetJob("c1", "dockside")).toMatchObject({ succeeded: false, arrested: false, payout: 0 });
    expect(readCharacter(sqlite).cash).toBe(0);
  });

  it("raises the right attribute on success", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base, level: 3, strength: 5 });
    rolls(0, 99, 99);
    await runStreetJob("c1", "collection");
    expect(readCharacter(sqlite).strength).toBe(6);
  });

  it("works for every job key", async () => {
    for (const job of STREET_JOBS) {
      const { sqlite } = createTestDb();
      insertCharacter(sqlite, { ...base, level: 10 });
      rolls(0, 99, 99);
      expect((await runStreetJob("c1", job.key)).ok, job.key).toBe(true);
    }
  });

  it("refuses an unknown job", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { ...base });
    expect((await runStreetJob("c1", "nope")).ok).toBe(false);
  });
});

describe("job odds", () => {
  it("covers all 12 jobs and matches the success formula", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { dexterity: 9, strength: 5, endurance: 6, intelligence: 7, charisma: 8, street_smarts: 4, heat: 10 });
    const row = readCharacter(sqlite);

    const odds = await getStreetJobOdds(row);

    expect(Object.keys(odds)).toHaveLength(12);
    expect(odds.collection).toBe(streetJobSuccessChance(5, 10));
    expect(odds.night_haul).toBe(streetJobSuccessChance(6, 10));
    expect(odds.fence).toBe(streetJobSuccessChance(8, 10));
    expect(odds.courier).toBe(streetJobSuccessChance(9, 10));
  });
});

describe("Level 10 gear and the Underboss", () => {
  it("unlocks Cannon Special and the Plate Carrier at Level 10 for $18,000", () => {
    for (const [slot, name] of [["weapon", "Cannon Special"], ["armor", "Ceramic Plate Carrier"]] as const) {
      const item = findGear(slot, 4)!;
      expect(item).toMatchObject({ name, price: 18000, minLevel: 10, bonus: 28 });
      expect(checkGearPurchase({ item, level: 9, cash: 99999, currentTier: 3 }).ok).toBe(false);
      expect(checkGearPurchase({ item, level: 10, cash: 17999, currentTier: 3 }).ok).toBe(false);
      expect(checkGearPurchase({ item, level: 10, cash: 18000, currentTier: 3 }).ok).toBe(true);
    }
  });

  it("makes the Underboss a long shot without tier 4 gear and a fair fight with it", () => {
    const underboss = RIVALS.find((rival) => rival.key === "underboss")!;
    const stats = { strength: 8, endurance: 8, level: 10 };
    const tier3 = fighterPower(stats, { attack: 15, defense: 15 });
    const tier4 = fighterPower(stats, { attack: 28, defense: 28 });
    expect(tier3).toBe(82);
    expect(fightWinChance(tier3, underboss.power)).toBe(14);
    expect(fightWinChance(tier4, underboss.power)).toBe(66);
    expect(underboss).toMatchObject({ minLevel: 10, payout: 2800, xp: 180, heat: 8 });
  });

  it("refuses the Underboss below Level 10", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { level: 9, energy: 100 });
    expect((await fightRival("c1", "underboss")).ok).toBe(false);
    expect(readCharacter(sqlite).energy).toBe(100);
  });

  it("lets a Level 10 player fight him", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { level: 10, energy: 100, health: 100 });
    rolls(0);
    expect(await fightRival("c1", "underboss")).toMatchObject({ ok: true, won: true, payout: 2800 });
  });
});

describe("tier rules lookup", () => {
  it("finds the rules for each job tier", () => {
    expect(findTier(4).failArrestChance).toBe(15);
    expect(findTier(1).minLevel).toBe(1);
  });
});
