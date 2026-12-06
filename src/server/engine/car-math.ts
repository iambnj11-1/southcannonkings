import {
  CARS,
  TUNE_COST_SHARES,
  TUNE_REFUND_SHARE,
  type CarModel,
  type TunePart,
} from "@/server/catalog/cars";

export interface Car {
  id: string;
  modelKey: string;
  condition: number;
  engine: number;
  tires: number;
  paint: number;
  armor: number;
  isActive: boolean;
}

export interface CarBonuses {
  jobSuccess: number;
  heatReduction: number;
  bustReduction: number;
  defense: number;
}

export const NO_CAR_BONUSES: CarBonuses = { jobSuccess: 0, heatReduction: 0, bustReduction: 0, defense: 0 };

export function carBonuses(car: Car | undefined, model: CarModel | undefined): CarBonuses {
  if (!car || !model) return NO_CAR_BONUSES;
  return {
    jobSuccess: model.bonus + car.engine,
    heatReduction: car.tires,
    bustReduction: car.paint * 2,
    defense: car.armor * 2,
  };
}

/** Cost to tune one part up to `toLevel` (1 to 3). */
export function tuneCost(model: CarModel, toLevel: number) {
  return Math.round(model.value * (TUNE_COST_SHARES[toLevel - 1] ?? 0));
}

export function tuningSpent(model: CarModel, car: Car) {
  let total = 0;
  for (const part of ["engine", "tires", "paint", "armor"] as const) {
    for (let level = 1; level <= car[part]; level++) total += tuneCost(model, level);
  }
  return total;
}

/** Value scales with condition; half of the tuning money comes back. */
export function saleValue(model: CarModel, car: Car) {
  return Math.floor((model.value * car.condition) / 100) + Math.floor(tuningSpent(model, car) * TUNE_REFUND_SHARE);
}

type Check = { ok: true; cost: number; toLevel: number } | { ok: false; reason: string };

export function checkTune(input: { model?: CarModel; car?: Car; part: TunePart; cash: number }): Check {
  const { model, car, part, cash } = input;
  if (!model || !car) return { ok: false, reason: "Car not found." };
  if (model.maxTune <= 0) return { ok: false, reason: `The ${model.name} can't be tuned. Get a real car.` };
  if (car[part] >= model.maxTune) return { ok: false, reason: `That part is already maxed.` };
  const toLevel = car[part] + 1;
  const cost = tuneCost(model, toLevel);
  if (cash < cost) return { ok: false, reason: "Not enough cash." };
  return { ok: true, cost, toLevel };
}

export function checkSell(input: { model?: CarModel; car?: Car; carCount: number }):
  | { ok: true; value: number }
  | { ok: false; reason: string } {
  const { model, car, carCount } = input;
  if (!model || !car) return { ok: false, reason: "Car not found." };
  if (carCount <= 1) return { ok: false, reason: "You can't sell your only car." };
  return { ok: true, value: saleValue(model, car) };
}

/** Chance (percent) that stealing a car works, kept to 25–80. */
export function stealChance(dexterity: number, streetSmarts: number, heat: number) {
  return Math.max(25, Math.min(80, 45 + dexterity * 2 + streetSmarts - Math.floor(heat / 4)));
}

/** Weighted pick among the models unlocked at this level. `roll` is 0–99. */
export function pickCarModel(level: number, roll: number): CarModel {
  const unlocked = CARS.filter((car) => car.minLevel <= level && car.weight > 0);
  const total = unlocked.reduce((sum, car) => sum + car.weight, 0);
  let point = Math.floor((roll / 100) * total);
  for (const car of unlocked) {
    if (point < car.weight) return car;
    point -= car.weight;
  }
  return unlocked[0];
}
