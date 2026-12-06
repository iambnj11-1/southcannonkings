import { describe, expect, it } from "vitest";
import { MAX_OG_RANK, OGS, findOg, rankPower, trainCost } from "@/server/catalog/ogs";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { getCrew, trainOg } from "@/server/engine/crew";
import {
  CREW_FIGHT_POWER_CAP,
  CREW_HEAT_CUT_CAP,
  checkTrain,
  crewBonuses,
  crewDaily,
  type CrewMember,
} from "@/server/engine/crib-math";
import { fightWinChance } from "@/server/engine/fight-math";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

const NOW = 1_000_000;
const dre = findOg("lil_dre")!;
const ro = findOg("big_ro")!;
const unc = findOg("unc")!;
const member = (key: string, rank = 1, injuredUntil: number | null = null): CrewMember => ({ key, injuredUntil, rank });

type Sqlite = ReturnType<typeof createTestDb>["sqlite"];
const addOg = (sqlite: Sqlite, key: string, rank = 1, injuredUntil: number | null = null) =>
  sqlite
    .prepare("INSERT INTO character_ogs (id, character_id, og_key, injured_until, hired_at, og_rank) VALUES (?, 'c1', ?, ?, 1, ?)")
    .run(`og-${key}`, key, injuredUntil, rank);

describe("rank math", () => {
  it("scales power by 100%, 125% and 150% in whole points", () => {
    expect([1, 2, 3].map((rank) => rankPower(dre, rank))).toEqual([4, 5, 6]);
    expect([1, 2, 3].map((rank) => rankPower(ro, rank))).toEqual([10, 12, 15]);
    expect([1, 2, 3].map((rank) => rankPower(unc, rank))).toEqual([22, 27, 33]);
  });

  it("treats a rank outside 1 to 3 as the nearest real rank", () => {
    expect(rankPower(ro, 0)).toBe(10);
    expect(rankPower(ro, 9)).toBe(15);
  });

  it("costs 100% of the hire price for rank 2 and 250% for rank 3, and nothing past that", () => {
    expect(trainCost(ro, 1)).toBeNull();
    expect(trainCost(ro, 2)).toBe(900);
    expect(trainCost(ro, 3)).toBe(2250);
    expect(trainCost(ro, 4)).toBeNull();
  });

  it("makes every OG stronger and costlier at each rank", () => {
    for (const og of OGS) {
      expect(rankPower(og, 2)).toBeGreaterThan(rankPower(og, 1));
      expect(rankPower(og, 3)).toBeGreaterThan(rankPower(og, 2));
      expect(trainCost(og, 3)!).toBeGreaterThan(trainCost(og, 2)!);
    }
  });

  it("raids use the ranked power", () => {
    expect(crewBonuses([member("unc", 3)], NOW)).toEqual({ lookout: 0, muscle: 33 });
    expect(crewBonuses([member("lil_dre", 2), member("unc", 1, NOW + 5)], NOW)).toEqual({ lookout: 5, muscle: 0 });
  });
});

describe("checkTrain", () => {
  it("allows a healthy OG with enough cash", () => {
    expect(checkTrain({ og: ro, member: member("big_ro"), cash: 900, now: NOW })).toEqual({ ok: true, cost: 900 });
    expect(checkTrain({ og: ro, member: member("big_ro", 2), cash: 2250, now: NOW })).toEqual({ ok: true, cost: 2250 });
  });

  it("refuses without the OG, at max rank, when hurt, or without cash", () => {
    expect(checkTrain({ og: ro, member: undefined, cash: 9999, now: NOW }).ok).toBe(false);
    expect(checkTrain({ og: undefined, member: member("big_ro"), cash: 9999, now: NOW }).ok).toBe(false);
    expect(checkTrain({ og: ro, member: member("big_ro", MAX_OG_RANK), cash: 9999, now: NOW }).ok).toBe(false);
    expect(checkTrain({ og: ro, member: member("big_ro", 1, NOW + 1), cash: 9999, now: NOW }).ok).toBe(false);
    expect(checkTrain({ og: ro, member: member("big_ro"), cash: 899, now: NOW }).ok).toBe(false);
  });
});

describe("daily crew effects", () => {
  it("each healthy lookout takes 1 Heat off, capped", () => {
    expect(crewDaily([], NOW)).toEqual({ heatCut: 0, fightPower: 0 });
    expect(crewDaily([member("lil_dre")], NOW).heatCut).toBe(1);
    expect(crewDaily([member("lil_dre"), member("mama_tee")], NOW).heatCut).toBe(2);
    expect(crewDaily([member("lil_dre"), member("mama_tee"), member("lil_dre")], NOW).heatCut).toBe(CREW_HEAT_CUT_CAP);
  });

  it("an injured lookout takes nothing off, and rank does not add Heat cuts", () => {
    expect(crewDaily([member("lil_dre", 1, NOW + 1)], NOW).heatCut).toBe(0);
    expect(crewDaily([member("lil_dre", 3)], NOW).heatCut).toBe(1);
  });

  it("muscle adds 1 Fight power per 10 muscle points, capped", () => {
    expect(crewDaily([member("big_ro")], NOW).fightPower).toBe(1);
    expect(crewDaily([member("unc")], NOW).fightPower).toBe(2);
    expect(crewDaily([member("big_ro", 3), member("unc", 3)], NOW).fightPower).toBe(CREW_FIGHT_POWER_CAP);
    expect(crewDaily([member("unc", 1, NOW + 1)], NOW).fightPower).toBe(0);
  });

  it("lookouts add no Fight power and muscle adds no Heat cut", () => {
    expect(crewDaily([member("mama_tee", 3)], NOW).fightPower).toBe(0);
    expect(crewDaily([member("unc", 3)], NOW).heatCut).toBe(0);
  });
});

describe("balance limits", () => {
  it("the best possible crew never beats the caps", () => {
    const best = OGS.map((og) => member(og.key, MAX_OG_RANK));
    const daily = crewDaily(best, NOW);
    expect(daily.heatCut).toBeLessThanOrEqual(CREW_HEAT_CUT_CAP);
    expect(daily.fightPower).toBeLessThanOrEqual(CREW_FIGHT_POWER_CAP);
  });

  it("the Fight bonus is worth at most 8 points of win chance", () => {
    const even = fightWinChance(50, 50);
    expect(fightWinChance(50 + CREW_FIGHT_POWER_CAP, 50) - even).toBe(CREW_FIGHT_POWER_CAP * 2);
    expect(CREW_FIGHT_POWER_CAP * 2).toBeLessThanOrEqual(8);
  });

  it("training an OG to the top costs 3.5 times the hire price", () => {
    for (const og of OGS) {
      expect(trainCost(og, 2)! + trainCost(og, 3)!).toBe(Math.round(og.price * 3.5));
    }
  });
});

describe("training (real SQL)", () => {
  it("trains one rank, charges once and logs it", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 2000 });
    addOg(sqlite, "big_ro");

    const result = await trainOg("c1", "big_ro", NOW);

    expect(result).toMatchObject({ ok: true, name: "Big Ro", rank: 2, cost: 900 });
    expect(readCharacter(sqlite).cash).toBe(1100);
    expect(await getCrew("c1")).toEqual([{ key: "big_ro", injuredUntil: null, rank: 2 }]);
    const log = sqlite.prepare("SELECT cash_delta FROM activity_logs WHERE summary = 'Trained Big Ro to rank 2.'").get() as { cash_delta: number };
    expect(log.cash_delta).toBe(-900);
  });

  it("trains up to rank 3, then refuses", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 10_000 });
    addOg(sqlite, "big_ro");

    expect((await trainOg("c1", "big_ro", NOW)).ok).toBe(true);
    expect((await trainOg("c1", "big_ro", NOW)).ok).toBe(true);
    const third = await trainOg("c1", "big_ro", NOW);

    expect(third.ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(10_000 - 900 - 2250);
    expect((await getCrew("c1"))[0].rank).toBe(3);
  });

  it("double click: trained once, charged once", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000 });
    addOg(sqlite, "big_ro");

    const results = await Promise.all([trainOg("c1", "big_ro", NOW), trainOg("c1", "big_ro", NOW)]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(4100);
    expect((await getCrew("c1"))[0].rank).toBe(2);
  });

  it("five clicks at once still train one rank and charge once", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 9000 });
    addOg(sqlite, "unc");

    const results = await Promise.all(Array.from({ length: 5 }, () => trainOg("c1", "unc", NOW)));

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(5000);
    expect((await getCrew("c1"))[0].rank).toBe(2);
  });

  it("refuses without cash and changes nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 899 });
    addOg(sqlite, "big_ro");

    const result = await trainOg("c1", "big_ro", NOW);

    expect(result.ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(899);
    expect((await getCrew("c1"))[0].rank).toBe(1);
    expect(sqlite.prepare("SELECT COUNT(*) AS n FROM activity_logs WHERE category = 'crew'").get()).toEqual({ n: 0 });
  });

  it("refuses an injured OG, an OG you have not hired and an unknown OG", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 9000 });
    addOg(sqlite, "big_ro", 1, NOW + 60_000);

    expect((await trainOg("c1", "big_ro", NOW)).ok).toBe(false);
    expect((await trainOg("c1", "unc", NOW)).ok).toBe(false);
    expect((await trainOg("c1", "nobody", NOW)).ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(9000);
  });

  it("trains an OG whose injury has already ended", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 9000 });
    addOg(sqlite, "big_ro", 1, NOW - 1);

    expect((await trainOg("c1", "big_ro", NOW)).ok).toBe(true);
  });

  it("training one OG leaves the others alone", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 9000 });
    addOg(sqlite, "big_ro");
    addOg(sqlite, "lil_dre");

    await trainOg("c1", "big_ro", NOW);

    const crew = await getCrew("c1");
    expect(crew.find((entry) => entry.key === "lil_dre")?.rank).toBe(1);
    expect(crew.find((entry) => entry.key === "big_ro")?.rank).toBe(2);
  });
});

describe("player bonuses include the crew", () => {
  it("adds lookout Heat cuts and muscle Fight power, and reports them separately", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0 });
    addOg(sqlite, "lil_dre");
    addOg(sqlite, "unc");

    const bonuses = await getPlayerBonuses("c1");

    expect(bonuses).toMatchObject({ heatReduction: 1, crewHeatCut: 1, attack: 2, crewFightPower: 2, defense: 0 });
  });

  it("ignores injured crew", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0 });
    addOg(sqlite, "lil_dre", 1, Date.now() + 60_000);
    addOg(sqlite, "unc", 1, Date.now() + 60_000);

    expect(await getPlayerBonuses("c1")).toMatchObject({ heatReduction: 0, crewHeatCut: 0, attack: 0, crewFightPower: 0 });
  });

  it("does not change raid Defense, which the raid code adds from crew itself", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0 });
    addOg(sqlite, "big_ro", 3);

    expect((await getPlayerBonuses("c1")).defense).toBe(0);
  });
});
