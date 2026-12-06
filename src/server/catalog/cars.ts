export interface CarModel {
  key: string;
  name: string;
  /** Sale value at 100 condition. Tuning costs scale from this. */
  value: number;
  minLevel: number;
  /** Street-job success points the car gives while it is your whip. */
  bonus: number;
  /** How often a stolen car is this model, among the models unlocked at your level. */
  weight: number;
}

export const CARS: CarModel[] = [
  { key: "old_school_delta_88", name: "Old-School Delta 88", value: 600, minLevel: 1, bonus: 3, weight: 60 },
  { key: "cannon_coupe", name: "Cannon Coupe", value: 2000, minLevel: 5, bonus: 6, weight: 30 },
  { key: "tuned_muscle", name: "Tuned Muscle", value: 6500, minLevel: 8, bonus: 9, weight: 10 },
];

export const STARTER_CAR_KEY = "old_school_delta_88";
export const STARTER_CAR_CONDITION = 80;

export type TunePart = "engine" | "tires" | "paint" | "armor";

export const TUNE_PARTS: { part: TunePart; label: string; effect: string }[] = [
  { part: "engine", label: "Engine", effect: "+1% job success" },
  { part: "tires", label: "Tires", effect: "-1 Heat per street job" },
  { part: "paint", label: "Paint", effect: "-2% bust arrest risk" },
  { part: "armor", label: "Armor", effect: "+2 fight Defense" },
];

export const MAX_TUNE_LEVEL = 3;
/** Cost of tuning a part to level 1, 2, 3 as a share of the car's value. */
export const TUNE_COST_SHARES = [0.15, 0.3, 0.45];
/** Share of tuning money you get back when you sell. */
export const TUNE_REFUND_SHARE = 0.5;

export const GARAGE_SIZE = 3;

export const STEAL_ENERGY_COST = 12;
export const STEAL_HEAT_ON_SUCCESS = 4;
export const STEAL_HEAT_ON_FAIL = 8;
export const STEAL_XP_ON_SUCCESS = 20;
export const STEAL_XP_ON_FAIL = 5;

export const findCar = (key: string) => CARS.find((car) => car.key === key);
