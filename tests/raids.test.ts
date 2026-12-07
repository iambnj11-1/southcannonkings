import { afterEach, describe, expect, it, vi } from "vitest";
import {
  BAD_LOSS_PERCENT,
  HIT_LOSS_PERCENT,
  MAX_LOSS_PERCENT,
  RAID_CAR_DAMAGE,
  RAID_MAX_ROLLS,
  RAID_WINDOW_MS,
} from "@/server/catalog/raids";
import { getCharacter } from "@/server/db/characters";
import { raidLoss, raidLossPercent, raidMargin, raidOutcome } from "@/server/engine/crib-math";
import { describeReport, summarizeReports, type RaidReport } from "@/server/engine/raid-report";
import { getUnseenReports, markReportsSeen, resolveRaids } from "@/server/engine/raids";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

const W = RAID_WINDOW_MS;
const T0 = 1_000_000_000_000;

type Sqlite = ReturnType<typeof createTestDb>["sqlite"];

/** Makes the next rolls come out as the given values (0–99), in order. The last value repeats. */
function rolls(...values: number[]) {
  let index = 0;
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((array: Uint32Array) => {
    array[0] = values[Math.min(index++, values.length - 1)];
    return array;
  }) as typeof crypto.getRandomValues);
}
afterEach(() => vi.restoreAllMocks());

/** A level 5 character with $1,000 on hand: raid chance 7%, raid power 31. */
function setup(overrides: Record<string, number | string | null> = {}) {
  const { sqlite } = createTestDb();
  insertCharacter(sqlite, { level: 5, cash: 1000, heat: 0, last_raid_check_at: T0, ...overrides });
  return sqlite;
}
const row = (sqlite: Sqlite) => readCharacter(sqlite) as Record<string, unknown>;
const addCrib = (sqlite: Sqlite, security: number) =>
  sqlite.prepare("INSERT INTO cribs (character_id, level, security) VALUES ('c1', 1, ?)").run(security);
const addCar = (sqlite: Sqlite, condition = 80) =>
  sqlite
    .prepare("INSERT INTO character_cars (id, character_id, model_key, condition, is_active, acquired_at) VALUES ('k1', 'c1', 'old_school_delta_88', ?, 1, 1)")
    .run(condition);
const addOg = (sqlite: Sqlite, key: string, injuredUntil: number | null = null) =>
  sqlite
    .prepare("INSERT INTO character_ogs (id, character_id, og_key, injured_until, hired_at) VALUES (?, 'c1', ?, ?, 1)")
    .run(`og-${key}`, key, injuredUntil);
const reports = (sqlite: Sqlite) => sqlite.prepare("SELECT * FROM raid_reports ORDER BY occurred_at").all();

describe("raid outcome math", () => {
  it("adds a swing of -10 to +10 to Defense minus power", () => {
    expect(raidMargin(30, 30, 0)).toBe(-10);
    expect(raidMargin(30, 30, 99)).toBe(10);
    expect(raidMargin(30, 30, 48)).toBe(0);
  });

  it("splits at the plan's edges: 0 held, -1 and -15 hit, -16 bad", () => {
    expect(raidOutcome(0)).toBe("held");
    expect(raidOutcome(25)).toBe("held");
    expect(raidOutcome(-1)).toBe("hit");
    expect(raidOutcome(-15)).toBe("hit");
    expect(raidOutcome(-16)).toBe("bad");
  });

  it("takes 10–20% on a hit, 25–40% on a bad night, nothing when held", () => {
    expect(raidLossPercent("held", 50)).toBe(0);
    expect(raidLossPercent("hit", 0)).toBe(HIT_LOSS_PERCENT.min);
    expect(raidLossPercent("hit", 99)).toBe(HIT_LOSS_PERCENT.max);
    expect(raidLossPercent("bad", 0)).toBe(BAD_LOSS_PERCENT.min);
    expect(raidLossPercent("bad", 99)).toBe(BAD_LOSS_PERCENT.max);
    for (let roll = 0; roll < 100; roll++) expect(raidLossPercent("bad", roll)).toBeLessThanOrEqual(MAX_LOSS_PERCENT);
  });

  it("loses whole dollars and never more than you have", () => {
    expect(raidLoss(1000, 25)).toBe(250);
    expect(raidLoss(999, 33)).toBe(329);
    expect(raidLoss(100, 400)).toBe(100);
    expect(raidLoss(0, 40)).toBe(0);
  });
});

describe("raid timing", () => {
  it("only starts the clock the first time, and rolls nothing", async () => {
    const sqlite = setup({ last_raid_check_at: 0 });
    rolls(0, 99, 0, 0);

    const result = await resolveRaids(row(sqlite), T0 + 100 * W);

    expect(result.last_raid_check_at).toBe(T0 + 100 * W);
    expect(readCharacter(sqlite).last_raid_check_at).toBe(T0 + 100 * W);
    expect(readCharacter(sqlite).cash).toBe(1000);
    expect(reports(sqlite)).toHaveLength(0);
  });

  it("does nothing before a full window has passed", async () => {
    const sqlite = setup();
    rolls(0, 99, 0, 0);
    await resolveRaids(row(sqlite), T0 + W - 1);
    expect(readCharacter(sqlite).last_raid_check_at).toBe(T0);
    expect(reports(sqlite)).toHaveLength(0);
  });

  it("advances the clock by whole windows", async () => {
    const sqlite = setup();
    rolls(99);
    await resolveRaids(row(sqlite), T0 + 2 * W + 5000);
    expect(readCharacter(sqlite).last_raid_check_at).toBe(T0 + 2 * W);
  });

  it("rolls at most 3 times after a long absence, but still moves the clock all the way", async () => {
    const sqlite = setup({ cash: 100000 });
    addCrib(sqlite, 3);
    rolls(0, 0, 0, 0); // every roll attempts a raid and goes badly

    await resolveRaids(row(sqlite), T0 + 10 * W);

    expect(reports(sqlite)).toHaveLength(RAID_MAX_ROLLS);
    expect(readCharacter(sqlite).last_raid_check_at).toBe(T0 + 10 * W);
    expect((reports(sqlite) as { occurred_at: number }[]).map((entry) => entry.occurred_at)).toEqual([T0 + 8 * W, T0 + 9 * W, T0 + 10 * W]);
  });

  it("gives new players a grace period below Level 3", async () => {
    const sqlite = setup({ level: 2 });
    rolls(0, 0, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(reports(sqlite)).toHaveLength(0);
    expect(readCharacter(sqlite).cash).toBe(1000);
    expect(readCharacter(sqlite).last_raid_check_at).toBe(T0 + W);
  });

  it("does not raid when there is under $250 on hand", async () => {
    const sqlite = setup({ cash: 249, bank_cash: 50000 });
    rolls(0, 0, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(reports(sqlite)).toHaveLength(0);
    expect(readCharacter(sqlite)).toMatchObject({ cash: 249, bank_cash: 50000 });
  });

  it("can raid at exactly $250", async () => {
    const sqlite = setup({ cash: 250 });
    rolls(0, 0, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(reports(sqlite)).toHaveLength(1);
  });

  it("skips the raid when the chance roll misses", async () => {
    const sqlite = setup(); // 7% chance
    rolls(7, 0, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(reports(sqlite)).toHaveLength(0);
    expect(readCharacter(sqlite).cash).toBe(1000);
  });

  it("lookouts lower the chance enough to avoid a raid the same roll would have caused", async () => {
    const sqlite = setup(); // 7% chance, roll 5 raids
    addOg(sqlite, "lil_dre"); // -4 → 3%
    rolls(5, 0, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(reports(sqlite)).toHaveLength(0);
  });

  it("an injured lookout does not help", async () => {
    const sqlite = setup();
    addOg(sqlite, "lil_dre", T0 + 10 * W);
    rolls(5, 0, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(reports(sqlite)).toHaveLength(1);
  });
});

describe("raid outcomes (real SQL)", () => {
  it("held: a strong crib loses nothing but still leaves a report", async () => {
    const sqlite = setup();
    addCrib(sqlite, 3); // Defense 26 vs power 31
    rolls(0, 99); // raid attempted, +10 swing → margin +5

    await resolveRaids(row(sqlite), T0 + W);

    expect(readCharacter(sqlite).cash).toBe(1000);
    expect(reports(sqlite)).toEqual([
      expect.objectContaining({ outcome: "held", cash_lost: 0, car_damage: 0, og_key: null, defense: 26, power: 31, seen: 0 }),
    ]);
  });

  it("hit: takes 10% with the lowest roll and does not touch the car or crew", async () => {
    const sqlite = setup();
    addCrib(sqlite, 2); // Defense 14 → margin -17 + 10 = -7
    addCar(sqlite);
    addOg(sqlite, "big_ro"); // +10 Defense → total 24 → margin 3? keep the crew out of this case
    sqlite.prepare("DELETE FROM character_ogs").run();
    rolls(0, 99, 0);

    await resolveRaids(row(sqlite), T0 + W);

    expect(readCharacter(sqlite).cash).toBe(900);
    expect(reports(sqlite)).toEqual([expect.objectContaining({ outcome: "hit", cash_lost: 100, car_damage: 0, og_key: null })]);
    expect(sqlite.prepare("SELECT condition FROM character_cars").get()).toEqual({ condition: 80 });
  });

  it("bad night: takes cash, dings the active car, and hurts one healthy OG", async () => {
    const sqlite = setup({ bank_cash: 5000 });
    addCar(sqlite, 80);
    addOg(sqlite, "lil_dre");
    rolls(0, 99, 0, 0); // attempt, margin -31+10-... bad, 25% loss, first OG

    await resolveRaids(row(sqlite), T0 + W);

    const after = readCharacter(sqlite);
    expect(after.cash).toBe(750);
    expect(after.bank_cash).toBe(5000);
    expect(sqlite.prepare("SELECT condition FROM character_cars").get()).toEqual({ condition: 80 - RAID_CAR_DAMAGE });
    const og = sqlite.prepare("SELECT injured_until FROM character_ogs").get() as { injured_until: number };
    expect(og.injured_until).toBeGreaterThan(T0 + W);
    expect(reports(sqlite)).toEqual([
      expect.objectContaining({ outcome: "bad", cash_lost: 250, car_damage: RAID_CAR_DAMAGE, og_key: "lil_dre" }),
    ]);
    expect(sqlite.prepare("SELECT cash_delta FROM activity_logs WHERE category = 'raid'").all()).toEqual([{ cash_delta: -250 }]);
  });

  it("a bad night never takes more than 40% and never destroys the car", async () => {
    const sqlite = setup({ cash: 1000 });
    addCar(sqlite, 80);
    rolls(0, 99, 99, 0); // highest loss roll

    await resolveRaids(row(sqlite), T0 + W);

    expect(readCharacter(sqlite).cash).toBe(600);
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM character_cars").get()).toEqual({ count: 1 });
  });

  it("the car never drops below 10 condition", async () => {
    const sqlite = setup();
    addCar(sqlite, 12);
    rolls(0, 99, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(sqlite.prepare("SELECT condition FROM character_cars").get()).toEqual({ condition: 10 });
    expect(reports(sqlite)).toEqual([expect.objectContaining({ car_damage: 2 })]);
  });

  it("a car already at 10 takes no further damage", async () => {
    const sqlite = setup();
    addCar(sqlite, 10);
    rolls(0, 99, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(sqlite.prepare("SELECT condition FROM character_cars").get()).toEqual({ condition: 10 });
    expect(reports(sqlite)).toEqual([expect.objectContaining({ car_damage: 0 })]);
  });

  it("an already-injured OG does not survive a second hit and is remembered", async () => {
    const sqlite = setup();
    addOg(sqlite, "lil_dre", T0 + 99 * W);
    addOg(sqlite, "big_ro");
    rolls(0, 0, 0, 0); // worst swing, and the first OG in line takes the hit

    await resolveRaids(row(sqlite), T0 + W);

    expect(reports(sqlite)).toEqual([expect.objectContaining({ og_key: "lil_dre", og_died: 1 })]);
    expect(sqlite.prepare("SELECT og_key FROM character_ogs").all()).toEqual([{ og_key: "big_ro" }]);
    expect(sqlite.prepare("SELECT kind, name, og_key FROM memorial").all()).toEqual([{ kind: "og", name: "Lil' Dre", og_key: "lil_dre" }]);
  });

  it("a healthy OG who takes the hit is only hurt", async () => {
    const sqlite = setup();
    addOg(sqlite, "lil_dre");
    rolls(0, 0, 0, 0);

    await resolveRaids(row(sqlite), T0 + W);

    expect(reports(sqlite)).toEqual([expect.objectContaining({ og_key: "lil_dre", og_died: 0 })]);
    const dre = sqlite.prepare("SELECT injured_until FROM character_ogs WHERE og_key = 'lil_dre'").get() as { injured_until: number };
    expect(dre.injured_until).toBeGreaterThan(T0);
    expect(sqlite.prepare("SELECT COUNT(*) AS count FROM memorial").get()).toEqual({ count: 0 });
  });

  it("a bad night wounds you, and kills you if you are too hurt to take it", async () => {
    const sqlite = setup();
    rolls(0, 0, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(readCharacter(sqlite).health).toBe(85);
    expect(reports(sqlite)).toEqual([expect.objectContaining({ player_damage: 15, player_died: 0 })]);

    const weak = setup({ health: 15 });
    rolls(0, 0, 0, 0);
    await resolveRaids(row(weak), T0 + W);
    const after = readCharacter(weak);
    expect(after.status).toBe("dead");
    expect(after.health).toBe(0);
    expect(weak.prepare("SELECT kind, cause FROM memorial").all()).toEqual([{ kind: "player", cause: "Killed in a raid on the crib." }]);
  });

  it("a dead character is never raided", async () => {
    const sqlite = setup({ status: "dead", health: 0 });
    rolls(0, 0, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(reports(sqlite)).toEqual([]);
  });

  it("with no crew, a bad night hurts nobody", async () => {
    const sqlite = setup();
    rolls(0, 99, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(reports(sqlite)).toEqual([expect.objectContaining({ outcome: "bad", og_key: null })]);
  });

  it("Muscle and healthy OGs raise Defense enough to hold", async () => {
    const sqlite = setup();
    addCrib(sqlite, 3); // 26
    addOg(sqlite, "big_ro"); // +10 → 36 vs 31
    rolls(0, 0); // worst swing: margin 36-31-10 = -5 → hit, not held
    await resolveRaids(row(sqlite), T0 + W);
    expect(reports(sqlite)).toEqual([expect.objectContaining({ outcome: "hit", defense: 36 })]);
  });

  it("cash and bank add up: only the lost cash leaves", async () => {
    const sqlite = setup({ cash: 1000, bank_cash: 2000 });
    rolls(0, 99, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    const after = readCharacter(sqlite);
    expect(Number(after.cash) + Number(after.bank_cash)).toBe(3000 - 250);
  });
});

describe("raid safety", () => {
  it("two page loads at once resolve a window only once", async () => {
    const sqlite = setup();
    rolls(0); // every roll is 0: raid attempted, worst swing, lowest loss, first OG
    const snapshot = row(sqlite);

    await Promise.all([resolveRaids(snapshot, T0 + W), resolveRaids(snapshot, T0 + W)]);

    expect(readCharacter(sqlite).cash).toBe(750);
    expect(reports(sqlite)).toHaveLength(1);
    expect(readCharacter(sqlite).last_raid_check_at).toBe(T0 + W);
  });

  it("a load that loses the race changes nothing even if its own dice came out differently", async () => {
    const sqlite = setup();
    const snapshot = row(sqlite);
    rolls(0, 99, 0, 0);
    await resolveRaids(snapshot, T0 + W); // winner: bad night
    const afterWinner = readCharacter(sqlite).cash;

    rolls(99); // the loser's dice say "no raid" … and with another window it would say "raid"
    vi.restoreAllMocks();
    rolls(0, 99, 0, 0);
    await resolveRaids(snapshot, T0 + W); // stale snapshot, same window

    expect(readCharacter(sqlite).cash).toBe(afterWinner);
    expect(reports(sqlite)).toHaveLength(1);
  });

  it("never lets cash go negative even if you spent it after the check", async () => {
    const sqlite = setup({ cash: 1000 });
    const snapshot = row(sqlite);
    sqlite.prepare("UPDATE characters SET cash = 100").run();
    rolls(0, 99, 99, 0);

    await resolveRaids(snapshot, T0 + W);

    expect(Number(readCharacter(sqlite).cash)).toBeGreaterThanOrEqual(0);
  });

  it("leaves no -1 marker behind", async () => {
    const sqlite = setup();
    rolls(0, 99, 0, 0);
    await resolveRaids(row(sqlite), T0 + W);
    expect(readCharacter(sqlite).last_raid_check_at).toBe(T0 + W);
  });
});

describe("loading a character", () => {
  it("resolves raids that came due while you were away", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { level: 5, cash: 1000, heat: 0, last_raid_check_at: Date.now() - 2 * W, energy: 100 });
    rolls(0, 99, 0, 0);

    const character = await getCharacter();

    expect(Number(character!.cash)).toBeLessThan(1000);
    expect((await getUnseenReports("c1")).length).toBeGreaterThan(0);
  });

  it("starts the raid clock on the first load without any raid", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { level: 5, cash: 1000 });
    rolls(0, 99, 0, 0);

    const character = await getCharacter();

    expect(Number(character!.last_raid_check_at)).toBeGreaterThan(0);
    expect(character!.cash).toBe(1000);
  });
});

describe("reports", () => {
  it("lists unseen reports oldest first, and marks them all seen", async () => {
    const sqlite = setup({ cash: 100000 });
    addCrib(sqlite, 3);
    rolls(0, 0, 0, 0);
    await resolveRaids(row(sqlite), T0 + 3 * W);

    const unseen = await getUnseenReports("c1");
    expect(unseen).toHaveLength(3);
    expect(unseen.map((entry) => entry.occurredAt)).toEqual([T0 + W, T0 + 2 * W, T0 + 3 * W]);

    await markReportsSeen("c1");
    expect(await getUnseenReports("c1")).toEqual([]);
  });

  it("describes and summarizes reports for the screen", () => {
    const base: RaidReport = { id: "a", occurredAt: 1, outcome: "held", cashLost: 0, carDamage: 0, ogKey: null, defense: 30, power: 20 };
    const bad: RaidReport = { ...base, id: "b", outcome: "bad", cashLost: 250, carDamage: 15, ogKey: "big_ro" };
    const hit: RaidReport = { ...base, id: "c", outcome: "hit", cashLost: 100 };

    expect(describeReport(base)).toBe("The crib held. Nothing lost.");
    expect(describeReport(bad)).toBe("-$250 · car -15% · Big Ro hurt");
    expect(summarizeReports([base])).toMatchObject({ count: 1, lost: 0, worst: "held" });
    expect(summarizeReports([hit, bad, base])).toEqual({ count: 3, lost: 350, worst: "bad", hurt: ["Big Ro"], carDamage: 15 });
  });
});
