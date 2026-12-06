export interface CarModel {
  key: string;
  name: string;
  /** Sale value at 100 condition. Tuning costs scale from this. */
  value: number;
  minLevel: number;
  /** Street-job success points the car gives while it is your whip. */
  bonus: number;
  /** How often a stolen car is this model, among the models unlocked at your level. 0 means it is never stolen. */
  weight: number;
  /** Highest tuning level any part can reach. 0 means this ride cannot be tuned at all. */
  maxTune: number;
}

export const MAX_TUNE_LEVEL = 3;

export const CARS: CarModel[] = [
  // The starter ride: cheap, never stolen, and stock only. Tuning bonuses do not depend on a ride's
  // price, so a tunable $120 bike would max out for pennies next to a real car.
  { key: "old_bike", name: "Old Bike", value: 120, minLevel: 1, bonus: 1, weight: 0, maxTune: 0 },
  { key: "old_school_delta_88", name: "Old-School Delta 88", value: 600, minLevel: 1, bonus: 3, weight: 60, maxTune: MAX_TUNE_LEVEL },
  { key: "cannon_coupe", name: "Cannon Coupe", value: 2000, minLevel: 5, bonus: 6, weight: 30, maxTune: MAX_TUNE_LEVEL },
  { key: "tuned_muscle", name: "Tuned Muscle", value: 6500, minLevel: 8, bonus: 9, weight: 10, maxTune: MAX_TUNE_LEVEL },
];

export const STARTER_CAR_KEY = "old_bike";
export const STARTER_CAR_CONDITION = 80;

export type TunePart = "engine" | "tires" | "paint" | "armor";

export const TUNE_PARTS: { part: TunePart; label: string; effect: string }[] = [
  { part: "engine", label: "Engine", effect: "+1% job success" },
  { part: "tires", label: "Tires", effect: "-1 Heat per street job" },
  { part: "paint", label: "Paint", effect: "-2% bust arrest risk" },
  { part: "armor", label: "Armor", effect: "+2 fight Defense" },
];

/** Cost of tuning a part to level 1, 2, 3 as a share of the car's value. */
export const TUNE_COST_SHARES = [0.15, 0.3, 0.45];
/** Share of tuning money you get back when you sell. */
export const TUNE_REFUND_SHARE = 0.5;

export const STEAL_ENERGY_COST = 12;
export const STEAL_HEAT_ON_SUCCESS = 4;
export const STEAL_HEAT_ON_FAIL = 8;
export const STEAL_XP_ON_SUCCESS = 20;
export const STEAL_XP_ON_FAIL = 5;

export const findCar = (key: string) => CARS.find((car) => car.key === key);
