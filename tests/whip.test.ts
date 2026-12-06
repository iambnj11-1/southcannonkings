import { afterEach, describe, expect, it, vi } from "vitest";
import { garageSize } from "@/server/engine/crib-math";
import { CARS, STEAL_ENERGY_COST, findCar } from "@/server/catalog/cars";
import { carBonuses, checkSell, checkTune, pickCarModel, saleValue, stealChance, tuneCost, tuningSpent, type Car } from "@/server/engine/car-math";
import { getPlayerBonuses } from "@/server/engine/bonuses";
import { driveCar, getCars, sellCar, stealCar, tuneCar } from "@/server/engine/garage";
import { runStreetJob } from "@/server/engine/jobs";
import { readFileSync } from "node:fs";
import { createCharacter } from "@/server/db/characters";
import { createTestDb, insertCharacter, readCharacter } from "./support/test-db";

const delta = findCar("old_school_delta_88")!;
const coupe = findCar("cannon_coupe")!;
const car = (overrides: Partial<Car> = {}): Car => ({
  id: "k1", modelKey: delta.key, condition: 80, engine: 0, tires: 0, paint: 0, armor: 0, isActive: true, ...overrides,
});

/** Makes the next rolls come out as the given values, in order (0–99). */
function rolls(...values: number[]) {
  let index = 0;
  vi.spyOn(crypto, "getRandomValues").mockImplementation(((array: Uint32Array) => {
    array[0] = values[Math.min(index++, values.length - 1)];
    return array;
  }) as typeof crypto.getRandomValues);
}
afterEach(() => vi.restoreAllMocks());

function addCar(sqlite: ReturnType<typeof createTestDb>["sqlite"], id: string, modelKey: string, active = 0, extra: Record<string, number> = {}, acquired = 1) {
  const row = { condition: 80, engine: 0, tires: 0, paint: 0, armor: 0, ...extra };
  sqlite
    .prepare("INSERT INTO character_cars (id, character_id, model_key, condition, engine, tires, paint, armor, is_active, acquired_at) VALUES (?, 'c1', ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(id, modelKey, row.condition, row.engine, row.tires, row.paint, row.armor, active, acquired);
}

describe("car math", () => {
  it("has rising value, level gate and bonus across the real cars", () => {
    const cars = CARS.filter((entry) => entry.weight > 0);
    expect(cars.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < cars.length; i++) {
      expect(cars[i].value).toBeGreaterThan(cars[i - 1].value);
      expect(cars[i].minLevel).toBeGreaterThanOrEqual(cars[i - 1].minLevel);
      expect(cars[i].bonus).toBeGreaterThan(cars[i - 1].bonus);
    }
  });

  it("gives no bonuses without a car", () => {
    expect(carBonuses(undefined, undefined)).toEqual({ jobSuccess: 0, heatReduction: 0, bustReduction: 0, defense: 0 });
  });

  it("adds the base bonus plus each tuned part", () => {
    expect(carBonuses(car({ engine: 2, tires: 3, paint: 1, armor: 2 }), delta)).toEqual({
      jobSuccess: 3 + 2, heatReduction: 3, bustReduction: 2, defense: 4,
    });
  });

  it("charges 15%, 30%, 45% of the car's value per level", () => {
    expect(tuneCost(delta, 1)).toBe(90);
    expect(tuneCost(delta, 2)).toBe(180);
    expect(tuneCost(delta, 3)).toBe(270);
  });

  it("sells for value × condition plus half the tuning money", () => {
    expect(saleValue(delta, car())).toBe(480);
    const tuned = car({ engine: 2 });
    expect(tuningSpent(delta, tuned)).toBe(90 + 180);
    expect(saleValue(delta, tuned)).toBe(480 + 135);
  });

  it("checks tuning: cash and max level", () => {
    expect(checkTune({ model: delta, car: car(), part: "engine", cash: 89 }).ok).toBe(false);
    expect(checkTune({ model: delta, car: car(), part: "engine", cash: 90 })).toMatchObject({ ok: true, cost: 90, toLevel: 1 });
    expect(checkTune({ model: delta, car: car({ paint: 3 }), part: "paint", cash: 99999 }).ok).toBe(false);
  });

  it("will not sell your only car", () => {
    expect(checkSell({ model: delta, car: car(), carCount: 1 }).ok).toBe(false);
    expect(checkSell({ model: delta, car: car(), carCount: 2 })).toMatchObject({ ok: true, value: 480 });
  });

  it("keeps steal odds within 25–80", () => {
    expect(stealChance(0, 0, 100)).toBe(25);
    expect(stealChance(30, 30, 0)).toBe(80);
    expect(stealChance(9, 9, 22)).toBe(67);
  });

  it("only offers cars unlocked at your level", () => {
    for (const roll of [0, 50, 99]) expect(pickCarModel(1, roll).key).toBe(delta.key);
    expect(pickCarModel(5, 99).key).toBe(coupe.key);
    expect(pickCarModel(8, 99).key).toBe("tuned_muscle");
  });
});

describe("garage (real SQL)", () => {
  it("has no bonuses and no cars until one is added", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    expect(await getCars("c1")).toEqual([]);
    expect(await getPlayerBonuses("c1")).toMatchObject({ jobSuccess: 0, heatReduction: 0 });
  });

  it("tunes a part, charges once, and is safe against a double click", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 1000 });
    addCar(sqlite, "k1", delta.key, 1);

    const results = await Promise.all([tuneCar("c1", "k1", "engine"), tuneCar("c1", "k1", "engine")]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(910);
    expect((await getCars("c1"))[0].engine).toBe(1);
  });

  it("refuses tuning without cash and changes nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 50 });
    addCar(sqlite, "k1", delta.key, 1);

    expect((await tuneCar("c1", "k1", "engine")).ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(50);
    expect((await getCars("c1"))[0].engine).toBe(0);
  });

  it("refuses an unknown part", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 1000 });
    addCar(sqlite, "k1", delta.key, 1);
    expect((await tuneCar("c1", "k1", "nitro")).ok).toBe(false);
  });

  it("drives one car at a time", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    addCar(sqlite, "k1", delta.key, 1);
    addCar(sqlite, "k2", coupe.key, 0, {}, 2);

    expect((await driveCar("c1", "k2")).ok).toBe(true);

    const cars = await getCars("c1");
    expect(cars.filter((entry) => entry.isActive).map((entry) => entry.id)).toEqual(["k2"]);
    expect((await driveCar("c1", "k2")).ok).toBe(false);
    expect((await driveCar("c1", "nope")).ok).toBe(false);
  });

  it("sells for the formula, pays once, and hands the whip to another car", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0 });
    addCar(sqlite, "k1", delta.key, 1);
    addCar(sqlite, "k2", coupe.key, 0, {}, 2);

    const results = await Promise.all([sellCar("c1", "k1"), sellCar("c1", "k1")]);

    expect(results.filter((entry) => entry.ok)).toHaveLength(1);
    expect(readCharacter(sqlite).cash).toBe(480);
    const cars = await getCars("c1");
    expect(cars.map((entry) => [entry.id, entry.isActive])).toEqual([["k2", true]]);
  });

  it("will not sell your only car", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0 });
    addCar(sqlite, "k1", delta.key, 1);
    expect((await sellCar("c1", "k1")).ok).toBe(false);
    expect(await getCars("c1")).toHaveLength(1);
  });

  it("feeds the active car into job, heat and defense bonuses", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite);
    addCar(sqlite, "k1", delta.key, 0, { engine: 3, tires: 2, paint: 1, armor: 1 }); // parked: ignored
    addCar(sqlite, "k2", coupe.key, 1, { engine: 1, tires: 1, paint: 2, armor: 3 }, 2);

    expect(await getPlayerBonuses("c1")).toMatchObject({ jobSuccess: 6 + 1, heatReduction: 1, bustReduction: 4, defense: 6 });
  });

  it("tires cut Heat on a street job but never below 1", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { energy: 100, heat: 0 });
    addCar(sqlite, "k1", delta.key, 1, { tires: 3 });
    rolls(0, 99);

    const result = await runStreetJob("c1", "lookout");

    expect(result.ok && result.heatGain).toBeGreaterThanOrEqual(1);
    expect(Number(readCharacter(sqlite).heat)).toBeGreaterThanOrEqual(1);
  });
});

describe("stealCar (real SQL)", () => {
  it("adds a car, costs Energy, and makes it active if you had none", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { energy: 50, level: 1, dexterity: 9, street_smarts: 9 });
    rolls(0, 0, 0); // steal succeeds, first model, condition 50

    const result = await stealCar("c1");

    expect(result).toMatchObject({ ok: true, succeeded: true });
    const cars = await getCars("c1");
    expect(cars).toHaveLength(1);
    expect(cars[0]).toMatchObject({ modelKey: delta.key, isActive: true });
    expect(readCharacter(sqlite).energy).toBe(50 - STEAL_ENERGY_COST);
  });

  it("keeps your current whip when a second car arrives", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { energy: 50 });
    addCar(sqlite, "k1", delta.key, 1);
    rolls(0, 0, 0);

    await stealCar("c1");

    const cars = await getCars("c1");
    expect(cars).toHaveLength(2);
    expect(cars.filter((entry) => entry.isActive)).toHaveLength(1);
    expect(cars.find((entry) => entry.isActive)!.id).toBe("k1");
  });

  it("costs Energy and adds more Heat on a failure, with no car", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { energy: 50, heat: 0, dexterity: 1, street_smarts: 1 });
    rolls(99);

    const result = await stealCar("c1");

    expect(result).toMatchObject({ ok: true, succeeded: false, car: null });
    expect(await getCars("c1")).toHaveLength(0);
    expect(readCharacter(sqlite).heat).toBe(8);
  });

  it("refuses when the garage is full, without spending Energy", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { energy: 50 });
    for (let i = 0; i < garageSize(1); i++) addCar(sqlite, `k${i}`, delta.key, i === 0 ? 1 : 0, {}, i + 1);

    expect((await stealCar("c1")).ok).toBe(false);
    expect(readCharacter(sqlite).energy).toBe(50);
  });

  it("refuses without Energy or from Jail", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { energy: STEAL_ENERGY_COST - 1 });
    expect((await stealCar("c1")).ok).toBe(false);
    sqlite.prepare("UPDATE characters SET energy = 50, status = 'jail', status_until = ?").run(Date.now() + 60_000);
    expect((await stealCar("c1")).ok).toBe(false);
  });
});

describe("starter cars", () => {
  it("a new character starts with an active Old Bike", async () => {
    createTestDb();
    const result = await createCharacter({
      name: "Tester",
      archetype: "mechanic",
      avatarConfig: { skinTone: "deep", hairstyle: "fade", facialHair: "clean", outfit: "black-tee" },
      attributes: { strength: 5, dexterity: 5, endurance: 5, intelligence: 5, charisma: 5, streetSmarts: 5 },
    });
    expect(result.ok).toBe(true);
    const cars = await getCars(String(result.character!.id));
    expect(cars).toHaveLength(1);
    expect(cars[0]).toMatchObject({ modelKey: "old_bike", isActive: true, condition: 80 });
  });

  it("the migration gives existing players a car, honoring a Vehicle they bought", () => {
    const { sqlite } = createTestDb();
    for (const [id, tier] of [["a", 0], ["b", 2], ["c", 3]] as const) {
      insertCharacter(sqlite, { id, user_id: "u-" + id, name: "Player " + id });
      if (tier) sqlite.prepare("INSERT INTO character_gear (character_id, slot, tier) VALUES (?, 'vehicle', ?)").run(id, tier);
    }
    const sql = readFileSync("migrations/0006_whip.sql", "utf8");
    sqlite.exec(sql.slice(sql.indexOf("INSERT INTO character_cars")));

    const rows = sqlite.prepare("SELECT character_id, model_key, condition, is_active FROM character_cars ORDER BY character_id").all();
    expect(rows).toEqual([
      { character_id: "a", model_key: "old_school_delta_88", condition: 80, is_active: 1 },
      { character_id: "b", model_key: "cannon_coupe", condition: 100, is_active: 1 },
      { character_id: "c", model_key: "tuned_muscle", condition: 100, is_active: 1 },
    ]);
  });
});

describe("the starter bike", () => {
  const bike = findCar("old_bike")!;

  it("is the cheapest, weakest ride, never stolen and not tunable", () => {
    expect(bike).toBeDefined();
    expect(bike.weight).toBe(0);
    expect(bike.maxTune).toBe(0);
    for (const other of CARS.filter((entry) => entry !== bike)) {
      expect(bike.value).toBeLessThan(other.value);
      expect(bike.bonus).toBeLessThan(other.bonus);
      expect(other.maxTune).toBeGreaterThan(0);
    }
  });

  it("is never picked when stealing, at any level or roll", () => {
    for (const level of [1, 5, 8, 10]) {
      for (let roll = 0; roll < 100; roll++) expect(pickCarModel(level, roll).key).not.toBe("old_bike");
    }
  });

  it("gives its small job bonus and nothing else", () => {
    expect(carBonuses(car({ modelKey: bike.key }), bike)).toEqual({ jobSuccess: 1, heatReduction: 0, bustReduction: 0, defense: 0 });
  });

  it("refuses every tuning part, even with plenty of cash", () => {
    for (const part of ["engine", "tires", "paint", "armor"] as const) {
      expect(checkTune({ model: bike, car: car({ modelKey: bike.key }), part, cash: 99_999 }).ok).toBe(false);
    }
    expect(checkTune({ model: delta, car: car(), part: "engine", cash: 99_999 }).ok).toBe(true);
  });

  it("tuning a bike over the API changes nothing and charges nothing", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 5000 });
    addCar(sqlite, "b1", "old_bike", 1);

    const result = await tuneCar("c1", "b1", "engine");

    expect(result.ok).toBe(false);
    expect(readCharacter(sqlite).cash).toBe(5000);
    expect((await getCars("c1"))[0].engine).toBe(0);
  });

  it("a bike-only garage gives the bike bonus through getPlayerBonuses", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0 });
    addCar(sqlite, "b1", "old_bike", 1);

    expect(await getPlayerBonuses("c1")).toMatchObject({ jobSuccess: 1, heatReduction: 0, defense: 0 });
  });

  it("a garage with no vehicle at all still works and gives no bonus", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0 });

    expect(await getCars("c1")).toEqual([]);
    expect(await getPlayerBonuses("c1")).toMatchObject({ jobSuccess: 0, heatReduction: 0, defense: 0 });
  });

  it("cannot be sold while it is your only ride, but can once you own a real car", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0 });
    addCar(sqlite, "b1", "old_bike", 1);

    expect((await sellCar("c1", "b1")).ok).toBe(false);

    addCar(sqlite, "d1", "old_school_delta_88", 0, {}, 2);
    const sold = await sellCar("c1", "b1");

    expect(sold).toMatchObject({ ok: true, value: saleValue(bike, car({ modelKey: bike.key })) });
    const left = await getCars("c1");
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ modelKey: "old_school_delta_88", isActive: true });
  });

  it("a stolen car joins the garage next to the bike without taking over", async () => {
    const { sqlite } = createTestDb();
    insertCharacter(sqlite, { cash: 0, energy: 100, dexterity: 10, street_smarts: 10 });
    addCar(sqlite, "b1", "old_bike", 1);
    rolls(0, 0, 0);

    const result = await stealCar("c1");

    expect(result.ok && result.succeeded).toBe(true);
    const cars = await getCars("c1");
    expect(cars).toHaveLength(2);
    expect(cars.find((entry) => entry.modelKey === "old_bike")?.isActive).toBe(true);
    expect(cars.find((entry) => entry.modelKey !== "old_bike")?.modelKey).not.toBe("old_bike");
  });
});
