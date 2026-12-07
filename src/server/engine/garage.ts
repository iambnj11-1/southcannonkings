import { env } from "cloudflare:workers";
import {
  STEAL_ENERGY_COST,
  STEAL_HEAT_ON_FAIL,
  STEAL_HEAT_ON_SUCCESS,
  STEAL_XP_ON_FAIL,
  STEAL_XP_ON_SUCCESS,
  TUNE_PARTS,
  findCar,
  type TunePart,
} from "@/server/catalog/cars";
import { carBonuses, checkSell, checkTune, pickCarModel, stealChance, type Car } from "@/server/engine/car-math";
import { getCrib } from "@/server/engine/crib";
import { garageSize } from "@/server/engine/crib-math";
import { actionBlock } from "@/server/engine/danger";
import { randomPercent } from "@/server/engine/heat";
import { applyXp } from "@/server/engine/progression";

interface GarageDatabase {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
    };
  };
  batch<T = unknown>(statements: unknown[]): Promise<T[]>;
}

const db = () => (env as unknown as { DB: GarageDatabase }).DB;
type Changes = { meta: { changes: number } };

interface CarRow {
  id: string;
  model_key: string;
  condition: number;
  engine: number;
  tires: number;
  paint: number;
  armor: number;
  is_active: number;
}

const toCar = (row: CarRow): Car => ({
  id: row.id,
  modelKey: row.model_key,
  condition: Number(row.condition),
  engine: Number(row.engine),
  tires: Number(row.tires),
  paint: Number(row.paint),
  armor: Number(row.armor),
  isActive: Number(row.is_active) === 1,
});

export async function getCars(characterId: string): Promise<Car[]> {
  const { results } = await db()
    .prepare(
      "SELECT id, model_key, condition, engine, tires, paint, armor, is_active FROM character_cars WHERE character_id = ? ORDER BY is_active DESC, acquired_at ASC",
    )
    .bind(characterId)
    .all<CarRow>();
  return results.map(toCar);
}

/** Bonuses from the car you are driving. Zero if you have none. */
export async function getActiveCarBonuses(characterId: string) {
  const car = (await getCars(characterId)).find((entry) => entry.isActive);
  return carBonuses(car, car ? findCar(car.modelKey) : undefined);
}

async function readCharacter(characterId: string) {
  return db()
    .prepare("SELECT level, cash, energy, heat, dexterity, street_smarts, xp, status, status_until FROM characters WHERE id = ?")
    .bind(characterId)
    .first<Record<string, number | string | null>>();
}

export async function driveCar(characterId: string, carId: string) {
  const cars = await getCars(characterId);
  const car = cars.find((entry) => entry.id === carId);
  if (!car) return { ok: false as const, reason: "Car not found." };
  if (car.isActive) return { ok: false as const, reason: "You're already driving that one." };
  // One statement flips every row at once, so there is never a moment with two (or no) active cars.
  const result = await db()
    .batch<Changes>([
      db()
        .prepare(
          "UPDATE character_cars SET is_active = CASE WHEN id = ? THEN 1 ELSE 0 END WHERE character_id = ? AND EXISTS (SELECT 1 FROM character_cars WHERE id = ? AND character_id = ?)",
        )
        .bind(carId, characterId, carId, characterId),
    ]);
  if ((result[0]?.meta.changes ?? 0) < 1) return { ok: false as const, reason: "Car not found." };
  return { ok: true as const, name: findCar(car.modelKey)?.name ?? "Car" };
}

export async function tuneCar(characterId: string, carId: string, part: string) {
  const database = db();
  const tunePart = TUNE_PARTS.find((entry) => entry.part === part)?.part as TunePart | undefined;
  if (!tunePart) return { ok: false as const, reason: "Unknown part." };

  const car = (await getCars(characterId)).find((entry) => entry.id === carId);
  const model = car ? findCar(car.modelKey) : undefined;
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  const check = checkTune({ model, car, part: tunePart, cash: Number(character.cash) });
  if (!check.ok || !car || !model) return { ok: false as const, reason: check.ok ? "Car not found." : check.reason };

  const label = TUNE_PARTS.find((entry) => entry.part === tunePart)!.label;
  // The log row has a fixed id per car, part and level: a repeat click rolls the whole batch back.
  const log = database
    .prepare(
      `INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at)
       SELECT ?, ?, 'whip', ?, ?, 0, ? WHERE (SELECT cash FROM characters WHERE id = ?) >= ?`,
    )
    .bind(`tune:${car.id}:${tunePart}:${check.toLevel}`, characterId, `Tuned ${model.name} ${label} to ${check.toLevel}.`, -check.cost, Date.now(), characterId, check.cost);
  const grant = database
    .prepare(`UPDATE character_cars SET ${tunePart} = ? WHERE id = ? AND character_id = ? AND ${tunePart} = ?`)
    .bind(check.toLevel, car.id, characterId, check.toLevel - 1);
  const charge = database
    .prepare("UPDATE characters SET cash = cash - ? WHERE id = ? AND cash >= ?")
    .bind(check.cost, characterId, check.cost);
  try {
    const result = await database.batch<Changes>([log, grant, charge]);
    if (result.some((entry) => entry.meta.changes !== 1)) return { ok: false as const, reason: "Not enough cash." };
  } catch {
    return { ok: false as const, reason: "That part was already tuned." };
  }
  return { ok: true as const, label, level: check.toLevel, cost: check.cost };
}

export async function sellCar(characterId: string, carId: string) {
  const database = db();
  const cars = await getCars(characterId);
  const car = cars.find((entry) => entry.id === carId);
  const model = car ? findCar(car.modelKey) : undefined;
  const check = checkSell({ model, car, carCount: cars.length });
  if (!check.ok || !car || !model) return { ok: false as const, reason: check.ok ? "Car not found." : check.reason };

  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'whip', ?, ?, 0, ?)",
    )
    .bind(`sell:${car.id}`, characterId, `Sold ${model.name}.`, check.value, Date.now());
  const remove = database.prepare("DELETE FROM character_cars WHERE id = ? AND character_id = ?").bind(car.id, characterId);
  const pay = database.prepare("UPDATE characters SET cash = cash + ? WHERE id = ?").bind(check.value, characterId);
  // If the sold car was the whip, the oldest remaining car takes over.
  const promote = database
    .prepare(
      `UPDATE character_cars SET is_active = 1
       WHERE id = (SELECT id FROM character_cars WHERE character_id = ? ORDER BY acquired_at ASC LIMIT 1)
         AND NOT EXISTS (SELECT 1 FROM character_cars WHERE character_id = ? AND is_active = 1)`,
    )
    .bind(characterId, characterId);
  try {
    const result = await database.batch<Changes>([log, remove, pay, promote]);
    if (result[1]?.meta.changes !== 1 || result[2]?.meta.changes !== 1) return { ok: false as const, reason: "That car is already gone." };
  } catch {
    return { ok: false as const, reason: "That car is already sold." };
  }
  return { ok: true as const, name: model.name, value: check.value };
}

export async function stealCar(characterId: string) {
  const database = db();
  const character = await readCharacter(characterId);
  if (!character) return { ok: false as const, reason: "Character not found." };
  const now = Date.now();
  const blocked = actionBlock({ status: character.status, statusUntil: character.status_until, heat: Number(character.heat), health: 100, now });
  if (blocked) return { ok: false as const, reason: blocked };
  if (Number(character.energy) < STEAL_ENERGY_COST) return { ok: false as const, reason: "Not enough Energy." };
  const cars = await getCars(characterId);
  const spots = garageSize((await getCrib(characterId)).level);
  if (cars.length >= spots) return { ok: false as const, reason: "Your garage is full. Sell a car first." };

  const chance = stealChance(Number(character.dexterity), Number(character.street_smarts), Number(character.heat));
  const succeeded = randomPercent() < chance;
  const model = succeeded ? pickCarModel(Number(character.level), randomPercent()) : undefined;
  const condition = 50 + (randomPercent() % 41);
  const xpGain = succeeded ? STEAL_XP_ON_SUCCESS : STEAL_XP_ON_FAIL;
  const heatGain = succeeded ? STEAL_HEAT_ON_SUCCESS : STEAL_HEAT_ON_FAIL;
  const progression = applyXp(Number(character.level), Number(character.xp), xpGain);

  const update = database
    .prepare(
      `UPDATE characters
       SET energy = energy - ?, heat = MIN(100, heat + ?), xp = ?, level = ?, unspent_skill_points = unspent_skill_points + ?
       WHERE id = ? AND energy >= ?`,
    )
    .bind(STEAL_ENERGY_COST, heatGain, progression.xp, progression.level, progression.skillPointsGained, characterId, STEAL_ENERGY_COST);
  const log = database
    .prepare(
      "INSERT INTO activity_logs (id, character_id, category, summary, cash_delta, xp_delta, created_at) VALUES (?, ?, 'whip', ?, 0, ?, ?)",
    )
    .bind(crypto.randomUUID(), characterId, succeeded ? `Stole a ${model!.name}.` : "Failed to steal a car.", xpGain, now);
  const statements: unknown[] = [update, log];
  if (model) {
    statements.push(
      database
        .prepare(
          `INSERT INTO character_cars (id, character_id, model_key, condition, is_active, acquired_at)
           SELECT ?, ?, ?, ?,
             CASE WHEN EXISTS (SELECT 1 FROM character_cars WHERE character_id = ? AND is_active = 1) THEN 0 ELSE 1 END, ?
           WHERE (SELECT COUNT(*) FROM character_cars WHERE character_id = ?) < ?`,
        )
        .bind(crypto.randomUUID(), characterId, model.key, condition, characterId, now, characterId, spots),
    );
  }
  const result = await database.batch<Changes>(statements);
  if (result[0]?.meta.changes !== 1) return { ok: false as const, reason: "The job could not be committed." };
  return {
    ok: true as const,
    succeeded,
    chance,
    car: model ? { name: model.name, condition } : null,
    heatGain,
    xpGain,
  };
}
